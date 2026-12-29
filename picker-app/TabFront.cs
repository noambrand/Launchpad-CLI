using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

namespace LaunchpadPicker
{
    // Which waiting tab is in front (docs/REQUIREMENTS-waiting-order.md, WO15, WO16).
    //
    // LaunchpadPicker.exe --tab-front <waiting folder>
    //   Started by waiting-order.js whenever a tab waits; a second one for the same folder ends at once. shown.txt in that
    //   folder lists the waiting tabs as they show now ("<process number><TAB><name>", no two names the same) and front.txt
    //   the one waiting-order.js takes for the tab in front. A few times a second this program reads the title of the window
    //   in front, only when that window belongs to Windows Terminal, whose title is the name of its open tab. When another
    //   waiting tab, or none, is in front, it runs `node waiting-order.js front <process number>`, which changes the colors.
    //   It ends when no tab waits or every waiting tab is gone. No window; it reads no keys and no screen.
    internal static class TabFront
    {
        private const int LookEveryMs = 300;            // a change counts once two looks agree, so switching windows doesn't flash
        private const int GoneEveryMs = 30 * 1000;      // how often it checks that the waiting tabs still exist
        private const int AgainMs = 10 * 1000;          // the same news is not repeated sooner, when it had no effect
        private const int HookMs = 15 * 1000;

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetWindowTextW(IntPtr window, StringBuilder text, int max);
        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint access, bool inherit, uint processId);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool QueryFullProcessImageNameW(IntPtr process, uint flags, StringBuilder name, ref uint size);
        [DllImport("kernel32.dll")]
        private static extern bool CloseHandle(IntPtr handle);
        private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

        // The title of the window in front when it is a Windows Terminal window, else null.
        internal static string TerminalTitle()
        {
            IntPtr window = GetForegroundWindow();
            if (window == IntPtr.Zero) return null;
            uint pid;
            GetWindowThreadProcessId(window, out pid);
            IntPtr process = pid == 0 ? IntPtr.Zero : OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
            if (process == IntPtr.Zero) return null;
            try
            {
                var name = new StringBuilder(1024);
                uint size = (uint)name.Capacity;
                if (!QueryFullProcessImageNameW(process, 0, name, ref size)) return null;
                if (!string.Equals(Path.GetFileName(name.ToString()), "WindowsTerminal.exe", StringComparison.OrdinalIgnoreCase)) return null;
            }
            finally
            {
                CloseHandle(process);
            }
            var title = new StringBuilder(1024);
            GetWindowTextW(window, title, title.Capacity);
            return title.ToString();
        }

        internal static void Run(string folder)
        {
            try
            {
                if (string.IsNullOrEmpty(folder) || !Directory.Exists(folder)) return;
                folder = Path.GetFullPath(folder);
                using (var only = new Mutex(false, "LaunchpadTabFront_" + Id(folder)))
                {
                    // Looked at once more after letting go: a tab that began to wait at that moment started a second
                    // watcher, which ended because this one was still here.
                    do
                    {
                        bool mine;
                        try { mine = only.WaitOne(0); } catch (AbandonedMutexException) { mine = true; }
                        if (!mine) return;
                        try { Watch(folder); } finally { only.ReleaseMutex(); }
                    } while (TabTitles.AnyTab(Shown(folder, null).Keys));
                }
            }
            catch
            {
                // Nothing to show: the colors then stay until an answer.
            }
        }

        private static string Id(string folder)
        {
            using (var sha = SHA256.Create())
                return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(folder.TrimEnd('\\').ToLowerInvariant())), 0, 8).Replace("-", "");
        }

        private static void Watch(string folder)
        {
            var shown = new Dictionary<uint, string>();
            var clock = Stopwatch.StartNew();
            long nextGone = 0, told = -AgainMs;
            uint last = uint.MaxValue, toldTab = uint.MaxValue;
            for (;;)
            {
                shown = Shown(folder, shown);
                if (shown.Count == 0) return;
                if (clock.ElapsedMilliseconds >= nextGone)
                {
                    if (!TabTitles.AnyTab(shown.Keys)) return;
                    nextGone = clock.ElapsedMilliseconds + GoneEveryMs;
                }
                uint front = InFront(shown);
                bool steady = front == last;
                last = front;
                if (steady && front != Known(folder) && (front != toldTab || clock.ElapsedMilliseconds - told >= AgainMs))
                {
                    Tell(front);
                    toldTab = front;
                    told = clock.ElapsedMilliseconds;
                }
                Thread.Sleep(LookEveryMs);
            }
        }

        private static uint InFront(Dictionary<uint, string> shown)
        {
            string title = TerminalTitle();
            if (!string.IsNullOrEmpty(title))
                foreach (var tab in shown)
                    if (tab.Value == title) return tab.Key;
            return 0;
        }

        // The waiting tabs: process number -> name. No file: none. A file that can't be read just now: as they were.
        private static Dictionary<uint, string> Shown(string folder, Dictionary<uint, string> before)
        {
            var tabs = new Dictionary<uint, string>();
            try
            {
                foreach (string line in File.ReadAllLines(Path.Combine(folder, "shown.txt"), new UTF8Encoding(false)))
                {
                    int tab = line.IndexOf('\t');
                    uint pid;
                    if (tab > 0 && uint.TryParse(line.Substring(0, tab), out pid)) tabs[pid] = line.Substring(tab + 1);
                }
            }
            catch (FileNotFoundException) { }
            catch (DirectoryNotFoundException) { }
            catch { return before ?? tabs; }
            return tabs;
        }

        private static uint Known(string folder)
        {
            uint tab;
            try { return uint.TryParse(File.ReadAllText(Path.Combine(folder, "front.txt")).Trim(), out tab) ? tab : 0; }
            catch { return 0; }
        }

        private static void Tell(uint tab)
        {
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            string js = Path.Combine(dir, "waiting-order.js");
            if (!File.Exists(js)) return;
            var psi = new ProcessStartInfo(WindowKeeper.FindNode(), "\"" + js + "\" front " + tab)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = dir,
            };
            try
            {
                using (Process p = Process.Start(psi)) p.WaitForExit(HookMs);
            }
            catch
            {
                // No Node just now: told again later.
            }
        }
    }
}
