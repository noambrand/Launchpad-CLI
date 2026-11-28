// Shown in the launcher's "Folder not found" tab (claudecode-launchpad.bat). The folder arrives as
// the only argument, never inside a command line, so every character of its name is printed as it
// is. Runs under cscript //U, so a Hebrew or Arabic folder name prints with its own letters.
//
// The terminal draws every line left to right, so a right-to-left word would show mirrored. Each run
// of right-to-left letters (with the spaces between them) is printed reversed, which the terminal
// then shows in reading order: "D:\<folder>" with the folder name readable right to left.

// Hebrew, Arabic, Syriac, Thaana, N'Ko, Samaritan, Mandaic and their presentation forms.
var RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

function visualOrder(s) {
  var out = "", i = 0;
  while (i < s.length) {
    if (!RTL.test(s.charAt(i))) { out += s.charAt(i); i++; continue; }
    var j = i, last = i;
    while (j < s.length && (RTL.test(s.charAt(j)) || s.charAt(j) === " ")) {
      if (RTL.test(s.charAt(j))) last = j;
      j++;
    }
    out += s.substring(i, last + 1).split("").reverse().join("");   // a run ends on a letter
    i = last + 1;
  }
  return out;
}

var dir = WScript.Arguments.length > 0 ? WScript.Arguments(0) : "";
WScript.Echo("");
WScript.Echo("  This folder could not be opened:");
WScript.Echo("    " + visualOrder(dir));
WScript.Echo("");
WScript.Echo("  Claude was NOT started, so nothing opened in the wrong place.");
WScript.Echo("  If it is on a network drive, connect that drive and launch again.");
WScript.Echo("");
WScript.StdOut.Write("  Press Enter to close this tab.");
try { WScript.StdIn.ReadLine(); } catch (e) {}
