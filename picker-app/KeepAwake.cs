using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;

namespace LaunchpadPicker
{
    // LaunchpadPicker.exe --keep-awake <folder> [--poll <seconds>] [--grace <seconds>]
    // Keeps Windows from sleeping by its idle timer while any <folder>\<session>.json holds an "until" time
    // (epoch seconds) still ahead; keep-awake.js writes those files from Claude Code's hooks. Uses the request a video
    // player makes (ES_CONTINUOUS | ES_SYSTEM_REQUIRED): the lid, the power button and Start, Sleep still sleep the PC,
    // and no power setting changes. Touches holder.pid every poll so keep-awake.js knows it runs, writes one line to
    // holder.log when the hold starts or ends, and exits by itself after <grace> seconds with nothing to hold.
    // Requirements: docs/REQUIREMENTS-keep-awake.md, KA4-KA6.
    internal static class KeepAwake
    {
        [DllImport("kernel32.dll")]
        private static extern uint SetThreadExecutionState(uint esFlags);

        private const uint ES_CONTINUOUS = 0x80000000;
        private const uint ES_SYSTEM_REQUIRED = 0x00000001;
        private const uint HOLD = ES_CONTINUOUS | ES_SYSTEM_REQUIRED;
        private const uint FREE = ES_CONTINUOUS;

        private static readonly Regex Until = new Regex("\"until\"\\s*:\\s*(\\d+)");

        internal static void Run(string[] args)
        {
            string dir = args[1];
            int poll = 20, grace = 90;
            for (int i = 2; i + 1 < args.Length; i += 2)
            {
                int n;
                if (!int.TryParse(args[i + 1], out n) || n < 1) continue;
                if (args[i] == "--poll") poll = n;
                else if (args[i] == "--grace") grace = n;
            }
            if (!Directory.Exists(dir)) return;
            string pidFile = Path.Combine(dir, "holder.pid");
            string log = Path.Combine(dir, "holder.log");
            string pid = Process.GetCurrentProcess().Id.ToString();
            Try(() => File.WriteAllText(pidFile, pid));

            bool holding = false;
            int idle = 0;
            while (true)
            {
                if (NeedAwake(dir, DateTimeOffset.UtcNow.ToUnixTimeSeconds()))
                {
                    SetThreadExecutionState(HOLD);
                    if (!holding)
                    {
                        uint r = SetThreadExecutionState(HOLD);   // returns the state just set: proof Windows took it
                        Try(() => File.AppendAllText(log, "hold " + r + Environment.NewLine));
                        holding = true;
                    }
                    idle = 0;
                }
                else
                {
                    if (holding)
                    {
                        SetThreadExecutionState(FREE);
                        Try(() => File.AppendAllText(log, "release" + Environment.NewLine));
                        holding = false;
                    }
                    idle += poll;
                    if (idle >= grace) break;
                }
                if (!Try(() => File.SetLastWriteTime(pidFile, DateTime.Now))) Try(() => File.WriteAllText(pidFile, pid));
                Thread.Sleep(poll * 1000);
            }
            SetThreadExecutionState(FREE);
            Try(() => File.Delete(pidFile));
        }

        private static bool NeedAwake(string dir, long now)
        {
            string[] files;
            try { files = Directory.GetFiles(dir, "*.json"); } catch { return false; }
            foreach (string f in files)
            {
                try
                {
                    Match m = Until.Match(File.ReadAllText(f));
                    long u;
                    if (m.Success && long.TryParse(m.Groups[1].Value, out u) && u > now) return true;
                }
                catch { /* a broken or vanished file is no request */ }
            }
            return false;
        }

        private static bool Try(Action a)
        {
            try { a(); return true; } catch { return false; }
        }
    }
}
