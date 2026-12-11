using System;
using System.Diagnostics;
using System.IO;

namespace LaunchpadPicker
{
    // LaunchpadPicker.exe --window-keeper
    // Started every 10 minutes by the person's scheduled task "ClaudeCode Launchpad\Window keeper". Runs
    // `node window-keeper.js tick` from this program's folder with no window and exits; window-keeper.js decides whether
    // to send the "hi". Requirements: docs/REQUIREMENTS-window-keeper.md, WK8 and WK9.
    internal static class WindowKeeper
    {
        private const string Check = "tick";   // window-keeper.js's one command

        internal static void Run()
        {
            try
            {
                string dir = AppDomain.CurrentDomain.BaseDirectory;
                string js = Path.Combine(dir, "window-keeper.js");
                if (!File.Exists(js)) return;
                var psi = new ProcessStartInfo(FindNode(), "\"" + js + "\" " + Check)
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WorkingDirectory = dir,
                };
                using (Process.Start(psi)) { }
            }
            catch
            {
                // No Node, or Windows refused: nothing to show; the next run tries again.
            }
        }

        // The same order the installer uses: the usual Node folders first, then PATH, then "node.exe".
        internal static string FindNode()
        {
            string[] fixedPaths =
            {
                Path.Combine(Environment.GetEnvironmentVariable("ProgramW6432") ?? "", "nodejs", "node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs", "node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "nodejs", "node.exe"),
            };
            foreach (string p in fixedPaths)
            {
                if (Path.IsPathRooted(p) && File.Exists(p)) return p;
            }
            foreach (string entry in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(';'))
            {
                string d = entry.Trim().Trim('"');
                if (d.Length == 0 || !Path.IsPathRooted(d)) continue;
                try
                {
                    string p = Path.Combine(d, "node.exe");
                    if (File.Exists(p)) return p;
                }
                catch { /* a malformed PATH entry */ }
            }
            return "node.exe";
        }
    }
}
