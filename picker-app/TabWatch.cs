using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace LaunchpadPicker
{
    // Reopen the open projects after a restart. Requirements: docs/REQUIREMENTS-reopen-after-restart.md.
    //
    // LaunchpadPicker.exe --tab-watch <record folder>
    //   Started by the launcher in each Claude Code tab (claudecode-launchpad.bat, right after `reopen-tabs.js record`),
    //   with `start`, so the process that started this one is that tab's cmd.exe. No window. While the tab is open the
    //   record is marked as seen every 10 minutes (RR6). When the tab ends while Windows keeps running (the person closed
    //   it), the record is removed after a 3-second second look (RR2). When Windows is shutting down, restarting or signing
    //   the person out, the record stays, with a "keep" file (RR3); a crash or a power cut leaves it too, since nothing runs.
    //   If the tab can't be found, the record is removed: a tab that can't be watched is never reopened (RR11).
    //
    // LaunchpadPicker.exe --reopen
    //   The person's startup entry at sign-in: runs `node reopen-tabs.js reopen` from this program's folder with no window
    //   and exits; reopen-tabs.js opens the kept tabs one at a time (RR4).
    //
    // Tests only: LAUNCHPAD_TEST_SHUTTING_DOWN=1 makes the watcher see Windows ending the session, and
    // LAUNCHPAD_TEST_SEEN_SEC sets the "seen" interval in seconds.
    internal static class TabWatch
    {
        [DllImport("user32.dll")]
        private static extern int GetSystemMetrics(int nIndex);
        private const int SM_SHUTTINGDOWN = 0x2000;   // nonzero while the session is shutting down, restarting or signing out

        [DllImport("ntdll.dll")]
        private static extern int NtQueryInformationProcess(IntPtr process, int infoClass, ref ProcessBasicInformation info, int size, out int returned);

        [StructLayout(LayoutKind.Sequential)]
        private struct ProcessBasicInformation
        {
            public IntPtr ExitStatus;
            public IntPtr PebBaseAddress;
            public IntPtr AffinityMask;
            public IntPtr BasePriority;
            public IntPtr UniqueProcessId;
            public IntPtr InheritedFromUniqueProcessId;
        }

        private const int SeenEveryMs = 10 * 60 * 1000;   // RR6
        private const int SecondLookMs = 3000;            // RR2: closed means closed only if Windows is still not ending

        private static string _record;
        private static volatile bool _ending;

        internal static void Run(string[] args)
        {
            try
            {
                _record = args.Length >= 2 ? args[1] : null;
                if (string.IsNullOrEmpty(_record) || !File.Exists(Path.Combine(_record, "tab.json"))) return;
                Process tab = TabProcess();
                if (tab == null) { Remove(); return; }

                // Windows tells running programs before it ends the session; this program's message loop hears it.
                SystemEvents.SessionEnding += (s, e) => { _ending = true; Keep(); };
                var loop = new ApplicationContext();
                var watcher = new Thread(() => Watch(tab)) { IsBackground = true };
                watcher.Start();
                Application.Run(loop);
            }
            catch
            {
                // Nothing to show: the launch goes on either way.
            }
        }

        private static void Watch(Process tab)
        {
            try
            {
                int every = SeenEveryMs;
                int sec;
                if (int.TryParse(Environment.GetEnvironmentVariable("LAUNCHPAD_TEST_SEEN_SEC"), out sec) && sec > 0) every = sec * 1000;
                while (!tab.WaitForExit(every)) Seen();
                if (Ending()) { Keep(); Environment.Exit(0); }
                Thread.Sleep(SecondLookMs);
                if (Ending()) { Keep(); Environment.Exit(0); }
                Remove();
            }
            catch
            {
            }
            Environment.Exit(0);
        }

        private static bool Ending()
        {
            if (_ending) return true;
            if (Environment.GetEnvironmentVariable("LAUNCHPAD_TEST_SHUTTING_DOWN") == "1") return true;
            try { return GetSystemMetrics(SM_SHUTTINGDOWN) != 0; } catch { return false; }
        }

        // The tab: the process that started this one (the launcher's cmd.exe in that tab), if it is still the same one.
        private static Process TabProcess()
        {
            try
            {
                Process me = Process.GetCurrentProcess();
                var info = new ProcessBasicInformation();
                int returned;
                if (NtQueryInformationProcess(me.Handle, 0, ref info, Marshal.SizeOf(info), out returned) != 0) return null;
                int parentId = info.InheritedFromUniqueProcessId.ToInt32();
                if (parentId <= 0) return null;
                Process parent = Process.GetProcessById(parentId);
                // A process id can be reused: the tab must have started before this program.
                if (parent.HasExited || parent.StartTime > me.StartTime) return null;
                return parent;
            }
            catch
            {
                return null;
            }
        }

        private static void Seen()
        {
            try
            {
                string f = Path.Combine(_record, "seen");
                if (!File.Exists(f)) File.WriteAllText(f, "");
                File.SetLastWriteTimeUtc(f, DateTime.UtcNow);
            }
            catch
            {
            }
        }

        private static void Keep()
        {
            try { File.WriteAllText(Path.Combine(_record, "keep"), ""); } catch { }
        }

        private static void Remove()
        {
            for (int i = 0; i < 3; i++)
            {
                try
                {
                    if (Directory.Exists(_record)) Directory.Delete(_record, true);
                    return;
                }
                catch
                {
                    Thread.Sleep(300);
                }
            }
        }

        internal static void Reopen()
        {
            try
            {
                string dir = AppDomain.CurrentDomain.BaseDirectory;
                string js = Path.Combine(dir, "reopen-tabs.js");
                if (!File.Exists(js)) return;
                var psi = new ProcessStartInfo(WindowKeeper.FindNode(), "\"" + js + "\" reopen")
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WorkingDirectory = dir,
                };
                using (Process.Start(psi)) { }
            }
            catch
            {
                // No Node, or Windows refused: the tabs are not reopened this time; the records wait for the next sign-in.
            }
        }
    }
}
