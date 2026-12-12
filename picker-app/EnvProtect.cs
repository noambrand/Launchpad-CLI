using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace LaunchpadPicker
{
    // A profile's environment values (API keys among them) are stored encrypted with Windows Data Protection (DPAPI)
    // for the current Windows account, never in plain text (docs/REQUIREMENTS-protected-env.md).
    //   - The picker's own file reads and writes pass through ForRead / ForWrite (HostBridge), so the page keeps working
    //     with the values as typed while the files hold them encrypted (SE1, SE4).
    //   - "--protect-saved [folder]" encrypts what an earlier version wrote in plain text (SE3): the installer runs it,
    //     and the picker does the same when it opens.
    //   - "--env-read <file>" gives the launcher the KEY=VAL lines of kivun-env.txt; "--unprotect" gives the Codex,
    //     Copilot and Antigravity runner one value. Both print to the calling program only (SE4); a value this Windows
    //     account can't read counts as empty (SE5).
    // An encrypted value is "dpapi:" + base64. Only the values change in a file; every other byte stays (SE2).
    internal static class EnvProtect
    {
        public const string Prefix = "dpapi:";
        private static readonly byte[] Entropy = Encoding.UTF8.GetBytes("ClaudeCode Launchpad CLI environment values v1");
        private static readonly UTF8Encoding Utf8 = new UTF8Encoding(false);
        // A JSON string member "envVars" (profiles.json) or "env" (a reopen record, Project history), as JSON.stringify writes it.
        private static readonly Regex EnvVarsMember = new Regex("(\"envVars\"\\s*:\\s*)(\"(?:[^\"\\\\]|\\\\.)*\")");
        private static readonly Regex EnvMember = new Regex("(\"env\"\\s*:\\s*)(\"(?:[^\"\\\\]|\\\\.)*\")");
        // The env object of a launch file: "env": { ... } (its span is found by ObjectEnd).
        private static readonly Regex EnvObjectStart = new Regex("(\"env\"\\s*:\\s*)\\{");

        public static bool IsProtected(string v)
        {
            return v != null && v.TrimStart().StartsWith(Prefix, StringComparison.Ordinal);
        }

        public static string Protect(string plain)
        {
            if (string.IsNullOrEmpty(plain) || IsProtected(plain)) return plain ?? "";
            byte[] blob = ProtectedData.Protect(Utf8.GetBytes(plain), Entropy, DataProtectionScope.CurrentUser);
            return Prefix + Convert.ToBase64String(blob);
        }

        // The plain text, or null when this Windows account can't read the value (SE5).
        public static string TryUnprotect(string value)
        {
            if (!IsProtected(value)) return value ?? "";
            try
            {
                string b64 = value.Trim().Substring(Prefix.Length);
                return Utf8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(b64), Entropy, DataProtectionScope.CurrentUser));
            }
            catch
            {
                return null;
            }
        }

        // ---- per file -----------------------------------------------------------------------------------------

        private enum Kind { Other, Profiles, EnvFile, Launch, Record }

        private static Kind KindOf(string path)
        {
            if (string.IsNullOrEmpty(path)) return Kind.Other;
            string name = Path.GetFileName(path).ToLowerInvariant();
            string parent = Path.GetFileName(Path.GetDirectoryName(Path.GetDirectoryName(path)) ?? "").ToLowerInvariant();
            switch (name)
            {
                case "profiles.json": return Kind.Profiles;
                case "kivun-env.txt": return Kind.EnvFile;
                case "project-history.json": return Kind.Record;
                case "tab.json": return parent == "open-tabs" ? Kind.Record : Kind.Other;
                case "launch.json": return parent == "launch" ? Kind.Launch : Kind.Other;
                default: return Kind.Other;
            }
        }

        // What the picker's write puts on disk (SE1).
        public static string ForWrite(string path, string content)
        {
            content = content ?? "";
            switch (KindOf(path))
            {
                case Kind.Profiles: return MapMembers(content, EnvVarsMember, Protect);
                case Kind.Record: return MapMembers(content, EnvMember, Protect);
                case Kind.EnvFile: return Protect(content);
                case Kind.Launch: return ProtectLaunchEnv(content);
                default: return content;
            }
        }

        // What the picker's read gets back: the values as typed; one this account can't read is empty (SE4, SE5).
        public static string ForRead(string path, string content)
        {
            content = content ?? "";
            switch (KindOf(path))
            {
                case Kind.Profiles: return MapMembers(content, EnvVarsMember, v => TryUnprotect(v) ?? "");
                case Kind.EnvFile: return IsProtected(content) ? (TryUnprotect(content) ?? "") : content;
                default: return content;
            }
        }

        // Replaces each matching string member's value by f(value); a member f leaves alone keeps its exact bytes.
        private static string MapMembers(string json, Regex member, Func<string, string> f)
        {
            var js = new JavaScriptSerializer();
            return member.Replace(json, m =>
            {
                string v;
                try { v = js.Deserialize<string>(m.Groups[2].Value); } catch { return m.Value; }
                if (v == null) return m.Value;
                string nv = f(v);
                return nv == v ? m.Value : m.Groups[1].Value + JsonString(nv);
            });
        }

        // "env": { ... } becomes "env": "dpapi:..." holding that object's JSON text.
        private static string ProtectLaunchEnv(string json)
        {
            Match m = EnvObjectStart.Match(json);
            if (!m.Success) return json;
            int open = m.Index + m.Groups[1].Length;
            int end = ObjectEnd(json, open);
            if (end < 0) return json;
            string obj = json.Substring(open, end - open + 1);
            return json.Substring(0, open) + JsonString(Protect(obj)) + json.Substring(end + 1);
        }

        // The index of the brace closing the object that opens at json[open], skipping strings; -1 if none.
        private static int ObjectEnd(string json, int open)
        {
            int depth = 0;
            bool inString = false;
            for (int i = open; i < json.Length; i++)
            {
                char c = json[i];
                if (inString)
                {
                    if (c == '\\') i++;
                    else if (c == '"') inString = false;
                    continue;
                }
                if (c == '"') inString = true;
                else if (c == '{') depth++;
                else if (c == '}' && --depth == 0) return i;
            }
            return -1;
        }

        // A JSON string literal the way JavaScript's JSON.stringify writes it, so a round trip gives back the same text.
        private static string JsonString(string s)
        {
            var sb = new StringBuilder(s.Length + 2);
            sb.Append('"');
            foreach (char c in s)
            {
                switch (c)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\b': sb.Append("\\b"); break;
                    case '\f': sb.Append("\\f"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (c < 0x20) sb.Append("\\u").Append(((int)c).ToString("x4"));
                        else sb.Append(c);
                        break;
                }
            }
            return sb.Append('"').ToString();
        }

        // ---- command-line modes -------------------------------------------------------------------------------

        // "--protect-saved [folder]" (SE3): every file of SE1 in the folder; a file already right is not rewritten.
        public static void ProtectSaved(string folder)
        {
            if (string.IsNullOrEmpty(folder) || !Directory.Exists(folder)) return;
            ConvertFile(Path.Combine(folder, "profiles.json"));
            ConvertFile(Path.Combine(folder, "kivun-env.txt"));
            ConvertFile(Path.Combine(folder, "project-history.json"));
            foreach (string sub in new[] { "open-tabs", "launch" })
            {
                string dir = Path.Combine(folder, sub);
                if (!Directory.Exists(dir)) continue;
                string file = sub == "open-tabs" ? "tab.json" : "launch.json";
                string[] items;
                try { items = Directory.GetDirectories(dir); } catch { continue; }
                foreach (string item in items) ConvertFile(Path.Combine(item, file));
            }
        }

        private static void ConvertFile(string path)
        {
            try
            {
                if (!File.Exists(path)) return;
                byte[] bytes = File.ReadAllBytes(path);
                bool bom = bytes.Length >= 3 && bytes[0] == 0xEF && bytes[1] == 0xBB && bytes[2] == 0xBF;
                string text = bom ? Utf8.GetString(bytes, 3, bytes.Length - 3) : Utf8.GetString(bytes);
                string converted = ForWrite(path, text);
                if (converted == text) return;
                string tmp = path + ".tmp-" + Guid.NewGuid().ToString("N");
                File.WriteAllText(tmp, converted, bom ? new UTF8Encoding(true) : Utf8);
                File.Replace(tmp, path, null);
            }
            catch
            {
                // A file that can't be converted now is converted at the next install or picker start.
            }
        }

        // "--env-read <file>": the KEY=VAL lines for the launcher; ":unreadable" when this account can't read them.
        public static int EnvRead(string file)
        {
            string text;
            try { text = File.Exists(file) ? File.ReadAllText(file, Utf8) : ""; } catch { text = ""; }
            string plain = IsProtected(text) ? TryUnprotect(text) : text;
            WriteOut(plain ?? ":unreadable\n");
            return 0;
        }

        // "--unprotect": one value on standard input, its plain text on standard output; exit 2 when unreadable.
        public static int UnprotectStdin()
        {
            string input;
            using (var r = new StreamReader(Console.OpenStandardInput(), Utf8)) input = r.ReadToEnd();
            string plain = TryUnprotect(input.Trim());
            if (plain == null) return 2;
            WriteOut(plain);
            return 0;
        }

        private static void WriteOut(string text)
        {
            byte[] b = Utf8.GetBytes(text);
            using (Stream o = Console.OpenStandardOutput()) o.Write(b, 0, b.Length);
        }
    }
}
