using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace LaunchpadPicker
{
    // Number the tabs that wait for the person (docs/REQUIREMENTS-waiting-order.md, WO5, Interfaces).
    //
    // LaunchpadPicker.exe --tab-of <process number>
    //   Prints the number of the program Windows Terminal started in the tab that process runs in: its first ancestor
    //   whose parent is WindowsTerminal.exe. Exit 0; exit 1 with nothing printed when there is none. waiting-order.js
    //   asks once per session, with its own number (a Claude Code hook runs in a console of its own, under Claude Code,
    //   under the launcher's cmd.exe, under Windows Terminal).
    //
    // LaunchpadPicker.exe --tab-titles <file>
    //   The file holds lines "<process number><TAB><name>" (UTF-8). For each line, only when that process is running, is
    //   cmd.exe and its parent is WindowsTerminal.exe, this program joins that console and sets its name, which Windows
    //   Terminal shows as the tab's name (the launcher opens these tabs with --useApplicationTitle). Writes
    //   "<process number><TAB>ok|gone|fail" lines to "<file>.out" and exits 0. No window, nothing else is touched.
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
            var report = new StringBuilder();
            foreach (string raw in lines)
            {
                string line = raw.TrimEnd('\r');
                int tab = line.IndexOf('\t');
                if (tab <= 0) continue;
                uint pid;
                if (!uint.TryParse(line.Substring(0, tab), out pid)) continue;
                string title = line.Substring(tab + 1);
                string result;
                if (!IsTabProgram(all, pid))
                {
                    result = "gone";
                }
                else
                {
                    FreeConsole();
                    result = AttachConsole(pid) && SetConsoleTitleW(title) ? "ok" : "fail";
                    FreeConsole();
                }
                report.Append(pid).Append('\t').Append(result).Append("\r\n");
            }
            try { File.WriteAllText(file + ".out", report.ToString(), new UTF8Encoding(false)); }
            catch { /* the hook then treats every tab as renamed */ }
            return 0;
        }
    }
}
