using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace LaunchpadPicker
{
    // The hour and color of the tabs that wait for the person (docs/REQUIREMENTS-waiting-order.md, WO5, WO14, WO15,
    // Interfaces).
    //
    // LaunchpadPicker.exe --tab-of <process number>
    //   Prints the number of the program Windows Terminal started in the tab that process runs in: its first ancestor
    //   whose parent is WindowsTerminal.exe. Exit 0; exit 1 with nothing printed when there is none. waiting-order.js
    //   asks once per session, with its own number (a Claude Code hook runs in a console of its own, under Claude Code,
    //   under the launcher's cmd.exe, under Windows Terminal).
    //
    // LaunchpadPicker.exe --tab-titles <file>
    //   The file holds lines "<process number><TAB><name>[<TAB>green|yellow|none]" (UTF-8). For each line, only when that
    //   process is running, is cmd.exe and its parent is WindowsTerminal.exe, this program joins that console and sets its
    //   name, which Windows Terminal shows as the tab's name (the launcher opens these tabs with --useApplicationTitle),
    //   and then its color: DECAC, "ESC[2;<text>;<tab>,|", points the tab at a color of the fixed 256-color table, and back
    //   at Windows Terminal's own look (263;264) for "none". The tab in front is named but never turned green or yellow.
    //   Writes "<process number><TAB>ok|front|gone|fail" lines to "<file>.out" and exits 0. No window, nothing else is
    //   touched.
    internal static class TabTitles
    {
        private const uint TH32CS_SNAPPROCESS = 0x00000002;
        private static readonly IntPtr INVALID_HANDLE_VALUE = new IntPtr(-1);

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct ProcessEntry32
        {
            public uint dwSize;
            public uint cntUsage;
            public uint th32ProcessID;
            public IntPtr th32DefaultHeapID;
            public uint th32ModuleID;
            public uint cntThreads;
            public uint th32ParentProcessID;
            public int pcPriClassBase;
            public uint dwFlags;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
            public string szExeFile;
        }

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint processId);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool Process32FirstW(IntPtr snapshot, ref ProcessEntry32 entry);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool Process32NextW(IntPtr snapshot, ref ProcessEntry32 entry);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CloseHandle(IntPtr handle);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool AttachConsole(uint processId);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool FreeConsole();
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool SetConsoleTitleW(string title);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr CreateFileW(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool GetConsoleMode(IntPtr output, out uint mode);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool SetConsoleMode(IntPtr output, uint mode);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool WriteConsoleW(IntPtr output, string text, uint length, out uint written, IntPtr reserved);

        private const uint GENERIC_READ_WRITE = 0xC0000000;
        private const uint FILE_SHARE_READ_WRITE = 0x3;
        private const uint OPEN_EXISTING = 3;
        private const uint ENABLE_PROCESSED_OUTPUT = 0x1;
        private const uint ENABLE_VIRTUAL_TERMINAL_PROCESSING = 0x4;

        private const int FrontWaitMs = 500;   // how long Windows Terminal may take to show a new name in its window title

        private struct Proc
        {
            public uint Parent;
            public string Name;
        }

        // Every running process: number -> its parent's number and its program's file name.
        private static Dictionary<uint, Proc> Processes()
        {
            var all = new Dictionary<uint, Proc>();
            IntPtr snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if (snap == INVALID_HANDLE_VALUE || snap == IntPtr.Zero) return all;
            try
            {
                var e = new ProcessEntry32 { dwSize = (uint)Marshal.SizeOf(typeof(ProcessEntry32)) };
                if (!Process32FirstW(snap, ref e)) return all;
                do
                {
                    all[e.th32ProcessID] = new Proc { Parent = e.th32ParentProcessID, Name = e.szExeFile ?? "" };
                } while (Process32NextW(snap, ref e));
            }
            finally
            {
                CloseHandle(snap);
            }
            return all;
        }

        private static bool Is(Proc p, string name)
        {
            return string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase);
        }

        // WO5: the program Windows Terminal started in a tab: cmd.exe whose parent is WindowsTerminal.exe, both running.
        private static bool IsTabProgram(Dictionary<uint, Proc> all, uint pid)
        {
            Proc p, parent;
            return pid != 0 && all.TryGetValue(pid, out p) && Is(p, "cmd.exe")
                && all.TryGetValue(p.Parent, out parent) && Is(parent, "WindowsTerminal.exe");
        }

        // WO16: is at least one of these still a tab's program?
        internal static bool AnyTab(IEnumerable<uint> pids)
        {
            var all = Processes();
            foreach (uint pid in pids) if (IsTabProgram(all, pid)) return true;
            return false;
        }

        // WO14. 46 and 220 are fixed entries of the 256-color table, so a color scheme does not change them.
        private static string Sequence(string color)
        {
            switch (color)
            {
                case "green": return "\x1b[2;16;46,|";
                case "yellow": return "\x1b[2;16;220,|";
                case "none": return "\x1b[2;263;264,|";
                default: return null;
            }
        }

        // Writes the color into the console this program has joined.
        private static bool Paint(string sequence)
        {
            IntPtr output = CreateFileW("CONOUT$", GENERIC_READ_WRITE, FILE_SHARE_READ_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero);
            if (output == INVALID_HANDLE_VALUE || output == IntPtr.Zero) return false;
            try
            {
                uint mode, written;
                if (!GetConsoleMode(output, out mode)) return false;
                bool off = (mode & ENABLE_VIRTUAL_TERMINAL_PROCESSING) == 0;   // at the plain prompt, after Claude ended
                if (off && !SetConsoleMode(output, mode | ENABLE_PROCESSED_OUTPUT | ENABLE_VIRTUAL_TERMINAL_PROCESSING)) return false;
                bool ok = WriteConsoleW(output, sequence, (uint)sequence.Length, out written, IntPtr.Zero);
                if (off) SetConsoleMode(output, mode);
                return ok;
            }
            finally
            {
                CloseHandle(output);
            }
        }

        private sealed class Line
        {
            public uint Pid;
            public string Name, Color, Result;
        }

        public static int TabOf(string arg)
        {
            uint pid;
            if (arg == null || !uint.TryParse(arg.Trim(), out pid) || pid == 0) return 1;
            var all = Processes();
            var seen = new HashSet<uint>();
            uint cur = pid;
            for (int step = 0; step < 32 && seen.Add(cur); step++)
            {
                Proc p, parent;
                if (!all.TryGetValue(cur, out p)) return 1;
                if (!all.TryGetValue(p.Parent, out parent)) return 1;
                if (Is(parent, "WindowsTerminal.exe"))
                {
                    Console.Out.Write(cur.ToString());
                    Console.Out.Flush();
                    return 0;
                }
                cur = p.Parent;
            }
            return 1;
        }

        public static int SetTitles(string file)
        {
            if (string.IsNullOrEmpty(file)) return 0;
            string[] lines;
            try { lines = File.ReadAllLines(file, new UTF8Encoding(false)); }
            catch { return 0; }
            var all = Processes();
            var plan = new List<Line>();
            foreach (string raw in lines)
            {
                string[] f = raw.TrimEnd('\r').Split('\t');
                uint pid;
                if (f.Length < 2 || !uint.TryParse(f[0], out pid)) continue;
                plan.Add(new Line { Pid = pid, Name = f[1], Color = f.Length > 2 ? f[2] : null });
            }
            bool coloring = false;
            foreach (Line l in plan)
            {
                if (!IsTabProgram(all, l.Pid)) { l.Result = "gone"; continue; }
                FreeConsole();
                l.Result = AttachConsole(l.Pid) && SetConsoleTitleW(l.Name) ? "ok" : "fail";
                FreeConsole();
                if (l.Result == "ok" && (l.Color == "green" || l.Color == "yellow")) coloring = true;
            }
            // WO15: no two waiting tabs have the same name, so the window's title says which of them is in front. It
            // follows the name just set with a short delay.
            Line front = null;
            for (int waited = 0; coloring && front == null && waited <= FrontWaitMs; waited += 50)
            {
                string title = TabFront.TerminalTitle();
                if (title == null) break;                 // the person is not in Windows Terminal
                front = plan.Find(l => l.Result == "ok" && l.Name == title && (l.Color == "green" || l.Color == "yellow"));
                if (front == null) Thread.Sleep(50);
            }
            foreach (Line l in plan)
            {
                string sequence = Sequence(l.Color);
                if (l.Result != "ok" || sequence == null) continue;
                if (l == front) { l.Result = "front"; continue; }
                FreeConsole();
                if (!AttachConsole(l.Pid) || !Paint(sequence)) l.Result = "fail";
                FreeConsole();
            }
            var report = new StringBuilder();
            foreach (Line l in plan) report.Append(l.Pid).Append('\t').Append(l.Result).Append("\r\n");
            try { File.WriteAllText(file + ".out", report.ToString(), new UTF8Encoding(false)); }
            catch { /* the hook then treats every tab as renamed */ }
            return 0;
        }
    }
}
