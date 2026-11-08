using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

namespace ViduitLauncher
{
    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            string baseDir = @"C:\Users\james\OneDrive\Documents\Desktop\MC_LAUNCHER_CRACKED\dist\VIDUIT_LAUUUUNCHER-win32-x64";
            string targetExe = Path.Combine(baseDir, "VIDUIT_LAUUUUNCHER.exe");

            if (File.Exists(targetExe))
            {
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = targetExe;
                    psi.WorkingDirectory = baseDir;
                    psi.UseShellExecute = true;
                    Process.Start(psi);
                }
                catch (Exception ex)
                {
                    MessageBox.Show("Failed to launch VIDUIT_LAUUUUNCHER: " + ex.Message, "VIDUIT_LAUUUUNCHER", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            }
            else
            {
                MessageBox.Show("Could not locate launcher files at:\n" + targetExe, "VIDUIT_LAUUUUNCHER Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }
}
