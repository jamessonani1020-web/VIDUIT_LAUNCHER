// Automated Windows Executable Setup Installer Builder for VIDUIT_LAUNCHER
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const AdmZip = require('adm-zip');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const appSourceDir = path.join(distDir, 'VIDUIT_LAUNCHER-win32-x64');
const payloadZip = path.join(distDir, 'app_payload.zip');
const setupExe = path.join(distDir, 'VIDUIT_LAUNCHER_v1.1.0_Setup.exe');

console.log('--- 0. Syncing fresh app files to packaged directory ---');
const appTargetDir = path.join(appSourceDir, 'resources', 'app');
fs.copyFileSync(path.join(rootDir, 'main.js'), path.join(appTargetDir, 'main.js'));
fs.copyFileSync(path.join(rootDir, 'preload.js'), path.join(appTargetDir, 'preload.js'));
fs.cpSync(path.join(rootDir, 'src'), path.join(appTargetDir, 'src'), { recursive: true, force: true });
console.log('Source files synced to packaged app!');

console.log('--- 1. Packaging App Payload into ZIP ---');
if (fs.existsSync(payloadZip)) fs.unlinkSync(payloadZip);

const zip = new AdmZip();
zip.addLocalFolder(appSourceDir);
zip.writeZip(payloadZip);
console.log(`Payload created: ${payloadZip} (${(fs.statSync(payloadZip).size / 1024 / 1024).toFixed(2)} MB)`);

const portableZip = path.join(distDir, 'VIDUIT_LAUNCHER-v1.1.0-Windows-x64.zip');
fs.copyFileSync(payloadZip, portableZip);
console.log(`Portable release updated: ${portableZip}`);

console.log('--- 2. Generating Standalone C# Installer Source ---');
const installerDir = path.join(rootDir, 'src', 'installer');
if (!fs.existsSync(installerDir)) fs.mkdirSync(installerDir, { recursive: true });

const installerCsPath = path.join(installerDir, 'Setup.cs');
const installerCode = `
using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Drawing;
using System.Diagnostics;
using System.Threading.Tasks;

namespace ViduitLauncherInstaller
{
    public class InstallerForm : Form
    {
        private ProgressBar progressBar;
        private Label statusLabel;
        private Label titleLabel;
        private Label subLabel;
        private Button installButton;
        private CheckBox launchCheck;
        private string installDir;

        public InstallerForm()
        {
            this.Text = "VIDUIT Launcher 1.1.0 Setup";
            this.Size = new Size(520, 360);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.BackColor = Color.FromArgb(20, 24, 34);
            this.ForeColor = Color.White;
            try { this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch {}

            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            installDir = Path.Combine(localAppData, "Programs", "VIDUIT_LAUNCHER");

            titleLabel = new Label()
            {
                Text = "VIDUIT LAUNCHER",
                Font = new Font("Segoe UI", 18, FontStyle.Bold),
                ForeColor = Color.FromArgb(129, 140, 248),
                Location = new Point(30, 25),
                AutoSize = true
            };
            this.Controls.Add(titleLabel);

            subLabel = new Label()
            {
                Text = "The World's Highest-FPS Cracked Minecraft Launcher\\nUniversal Skin/Cape Sync • 100% Offline Ready • Zero Restraints",
                Font = new Font("Segoe UI", 9.5f),
                ForeColor = Color.FromArgb(148, 163, 184),
                Location = new Point(32, 65),
                Size = new Size(450, 40)
            };
            this.Controls.Add(subLabel);

            Label destLabel = new Label()
            {
                Text = "Destination Folder: " + installDir,
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = Color.FromArgb(100, 116, 139),
                Location = new Point(32, 120),
                Size = new Size(450, 20)
            };
            this.Controls.Add(destLabel);

            progressBar = new ProgressBar()
            {
                Location = new Point(32, 155),
                Size = new Size(440, 24),
                Style = ProgressBarStyle.Continuous,
                Minimum = 0,
                Maximum = 100,
                Value = 0
            };
            this.Controls.Add(progressBar);

            statusLabel = new Label()
            {
                Text = "Ready to install. Click 'Install Now' to proceed.",
                Font = new Font("Segoe UI", 9),
                ForeColor = Color.FromArgb(226, 232, 240),
                Location = new Point(32, 188),
                Size = new Size(440, 25)
            };
            this.Controls.Add(statusLabel);

            launchCheck = new CheckBox()
            {
                Text = "Launch VIDUIT Launcher when setup finishes",
                Checked = true,
                Font = new Font("Segoe UI", 9),
                ForeColor = Color.FromArgb(203, 213, 225),
                Location = new Point(32, 225),
                AutoSize = true
            };
            this.Controls.Add(launchCheck);

            installButton = new Button()
            {
                Text = "Install Now",
                Font = new Font("Segoe UI", 10, FontStyle.Bold),
                BackColor = Color.FromArgb(99, 102, 241),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Location = new Point(332, 265),
                Size = new Size(140, 38),
                Cursor = Cursors.Hand
            };
            installButton.FlatAppearance.BorderSize = 0;
            installButton.Click += async (s, e) => await StartInstallation();
            this.Controls.Add(installButton);
        }

        private async Task StartInstallation()
        {
            installButton.Enabled = false;
            statusLabel.Text = "Preparing installation directory...";
            progressBar.Value = 10;

            try
            {
                await Task.Run(() =>
                {
                    if (!Directory.Exists(installDir))
                    {
                        Directory.CreateDirectory(installDir);
                    }

                    // Extract embedded payload
                    Invoke(new Action(() => {
                        statusLabel.Text = "Extracting VIDUIT Launcher binaries...";
                        progressBar.Value = 35;
                    }));

                    Assembly assembly = Assembly.GetExecutingAssembly();
                    using (Stream stream = assembly.GetManifestResourceStream("app_payload.zip"))
                    {
                        if (stream != null)
                        {
                            using (ZipArchive archive = new ZipArchive(stream))
                            {
                                int total = archive.Entries.Count;
                                int count = 0;
                                foreach (ZipArchiveEntry entry in archive.Entries)
                                {
                                    string destPath = Path.Combine(installDir, entry.FullName);
                                    if (string.IsNullOrEmpty(entry.Name))
                                    {
                                        Directory.CreateDirectory(destPath);
                                    }
                                    else
                                    {
                                        string dir = Path.GetDirectoryName(destPath);
                                        if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
                                        entry.ExtractToFile(destPath, true);
                                    }
                                    count++;
                                    if (count % 25 == 0)
                                    {
                                        int pct = 35 + (int)((count / (float)total) * 45);
                                        Invoke(new Action(() => progressBar.Value = Math.Min(80, pct)));
                                    }
                                }
                            }
                        }
                    }

                    // Create Desktop Shortcut
                    Invoke(new Action(() => {
                        statusLabel.Text = "Creating desktop and start menu shortcuts...";
                        progressBar.Value = 88;
                    }));

                    string exePath = Path.Combine(installDir, "VIDUIT_LAUNCHER.exe");
                    CreateShortcut(exePath, Environment.GetFolderPath(Environment.SpecialFolder.Desktop), "VIDUIT Launcher");
                    CreateShortcut(exePath, Environment.GetFolderPath(Environment.SpecialFolder.Programs), "VIDUIT Launcher");

                    Invoke(new Action(() => {
                        progressBar.Value = 100;
                        statusLabel.Text = "Installation complete!";
                    }));
                });

                if (launchCheck.Checked)
                {
                    string targetExe = Path.Combine(installDir, "VIDUIT_LAUNCHER.exe");
                    if (File.Exists(targetExe))
                    {
                        Process.Start(new ProcessStartInfo(targetExe) { WorkingDirectory = installDir });
                    }
                }

                MessageBox.Show("VIDUIT Launcher has been installed successfully!\\nA shortcut has been added to your Desktop.", "Installation Complete", MessageBoxButtons.OK, MessageBoxIcon.Information);
                this.Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show("Installation Error: " + ex.Message, "Setup Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                installButton.Enabled = true;
                statusLabel.Text = "Installation failed. Please try again.";
            }
        }

        private void CreateShortcut(string targetPath, string folder, string name)
        {
            try
            {
                string shortcutPath = Path.Combine(folder, name + ".lnk");
                Type t = Type.GetTypeFromCLSID(new Guid("72C24DD5-D70A-438B-84D3-7E04B0F25F9E"));
                dynamic shell = Activator.CreateInstance(t);
                dynamic shortcut = shell.CreateShortcut(shortcutPath);
                shortcut.TargetPath = targetPath;
                shortcut.WorkingDirectory = Path.GetDirectoryName(targetPath);
                shortcut.IconLocation = targetPath + ",0";
                shortcut.Description = "VIDUIT Launcher - Ultimate High-FPS Minecraft Launcher";
                shortcut.Save();
            }
            catch {}
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new InstallerForm());
        }
    }
}
`;

fs.writeFileSync(installerCsPath, installerCode, 'utf8');

console.log('--- 3. Compiling Standalone Setup.exe via csc.exe ---');
const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const icoPath = path.join(rootDir, 'src', 'renderer', 'assets', 'icon.ico');
const win32IconFlag = fs.existsSync(icoPath) ? `/win32icon:"${icoPath}"` : '';
const compileCmd = `"${cscPath}" /target:winexe /optimize+ ${win32IconFlag} /resource:"${payloadZip}",app_payload.zip /reference:System.IO.Compression.dll,System.IO.Compression.FileSystem.dll /out:"${setupExe}" "${installerCsPath}"`;

execSync(compileCmd, { stdio: 'inherit' });

console.log(`🎉 Windows Installer BUILD COMPLETE: ${setupExe} (${(fs.statSync(setupExe).size / 1024 / 1024).toFixed(2)} MB)`);

