// Automated Windows Executable Setup Installer Builder for VIDUIT_LAUNCHER
// Upgraded with Cyberpunk dark launcher theme, custom install directory picker, and shortcut options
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

console.log('--- 2. Generating Themed C# Installer Source ---');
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
        private Panel barTrack;
        private Panel barFill;
        private Label statusLabel;
        private Label pctLabel;
        private TextBox pathBox;
        private Button browseButton;
        private Button installButton;
        private Button cancelButton;
        private CheckBox desktopCheck;
        private CheckBox startMenuCheck;
        private CheckBox launchCheck;

        public InstallerForm()
        {
            this.Text = "VIDUIT Launcher 1.1.0 Setup";
            this.Size = new Size(580, 420);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.BackColor = Color.FromArgb(12, 14, 20);
            this.ForeColor = Color.FromArgb(245, 247, 255);
            try { this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch {}

            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string defaultDir = Path.Combine(localAppData, "Programs", "VIDUIT_LAUNCHER");

            // Top Accent Stripe (matching launcher Cyberpunk theme)
            Panel topBar = new Panel() { BackColor = Color.FromArgb(5, 217, 232), Location = new Point(0, 0), Size = new Size(580, 3) };
            this.Controls.Add(topBar);

            // Header Card
            Panel header = new Panel() { BackColor = Color.FromArgb(20, 24, 34), Location = new Point(0, 3), Size = new Size(580, 92) };
            header.Controls.Add(new Label()
            {
                Text = "VIDUIT LAUNCHER",
                Font = new Font("Segoe UI", 19, FontStyle.Bold),
                ForeColor = Color.FromArgb(252, 238, 10),
                Location = new Point(28, 16),
                AutoSize = true
            });
            header.Controls.Add(new Label()
            {
                Text = "v1.1.0  •  Windows x64  •  Cracked Sync  •  3-4GB Cool Mode",
                Font = new Font("Segoe UI", 9.5f),
                ForeColor = Color.FromArgb(147, 160, 184),
                Location = new Point(30, 54),
                AutoSize = true
            });
            this.Controls.Add(header);

            // Install Location Label + TextBox + Browse Button
            this.Controls.Add(new Label()
            {
                Text = "INSTALL LOCATION",
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(5, 217, 232),
                Location = new Point(30, 114),
                AutoSize = true
            });

            pathBox = new TextBox()
            {
                Text = defaultDir,
                Font = new Font("Segoe UI", 9.5f),
                BackColor = Color.FromArgb(21, 25, 36),
                ForeColor = Color.FromArgb(245, 247, 255),
                BorderStyle = BorderStyle.FixedSingle,
                Location = new Point(30, 136),
                Size = new Size(412, 28)
            };
            this.Controls.Add(pathBox);

            browseButton = new Button()
            {
                Text = "Browse...",
                Font = new Font("Segoe UI", 9, FontStyle.Bold),
                BackColor = Color.FromArgb(21, 25, 36),
                ForeColor = Color.FromArgb(245, 247, 255),
                FlatStyle = FlatStyle.Flat,
                Location = new Point(450, 135),
                Size = new Size(92, 27),
                Cursor = Cursors.Hand
            };
            browseButton.FlatAppearance.BorderColor = Color.FromArgb(5, 217, 232);
            browseButton.FlatAppearance.BorderSize = 1;
            browseButton.Click += (s, e) =>
            {
                using (FolderBrowserDialog fbd = new FolderBrowserDialog())
                {
                    fbd.Description = "Choose where to install VIDUIT Launcher";
                    fbd.SelectedPath = pathBox.Text;
                    if (fbd.ShowDialog() == DialogResult.OK && !string.IsNullOrWhiteSpace(fbd.SelectedPath))
                    {
                        string chosen = fbd.SelectedPath;
                        if (!chosen.EndsWith("VIDUIT_LAUNCHER", StringComparison.OrdinalIgnoreCase))
                        {
                            chosen = Path.Combine(chosen, "VIDUIT_LAUNCHER");
                        }
                        pathBox.Text = chosen;
                    }
                }
            };
            this.Controls.Add(browseButton);

            // Options
            desktopCheck = new CheckBox()
            {
                Text = "Create Desktop shortcut",
                Checked = true,
                Font = new Font("Segoe UI", 9),
                ForeColor = Color.FromArgb(226, 232, 240),
                Location = new Point(30, 178),
                AutoSize = true
            };
            startMenuCheck = new CheckBox()
            {
                Text = "Create Start Menu shortcut",
                Checked = true,
                Font = new Font("Segoe UI", 9),
                ForeColor = Color.FromArgb(226, 232, 240),
                Location = new Point(210, 178),
                AutoSize = true
            };
            launchCheck = new CheckBox()
            {
                Text = "Launch VIDUIT Launcher after installation",
                Checked = true,
                Font = new Font("Segoe UI", 9),
                ForeColor = Color.FromArgb(226, 232, 240),
                Location = new Point(30, 206),
                AutoSize = true
            };
            this.Controls.Add(desktopCheck);
            this.Controls.Add(startMenuCheck);
            this.Controls.Add(launchCheck);

            // Status & Percentage
            statusLabel = new Label()
            {
                Text = "Ready to install. Choose your folder and click Install.",
                Font = new Font("Segoe UI", 9),
                ForeColor = Color.FromArgb(147, 160, 184),
                Location = new Point(30, 248),
                Size = new Size(440, 22)
            };
            pctLabel = new Label()
            {
                Text = "0%",
                Font = new Font("Consolas", 9.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(252, 238, 10),
                Location = new Point(480, 248),
                Size = new Size(62, 22),
                TextAlign = ContentAlignment.MiddleRight
            };
            this.Controls.Add(statusLabel);
            this.Controls.Add(pctLabel);

            // Custom Cyberpunk Progress Bar
            barTrack = new Panel()
            {
                BackColor = Color.FromArgb(21, 25, 36),
                Location = new Point(30, 276),
                Size = new Size(512, 12)
            };
            barFill = new Panel()
            {
                BackColor = Color.FromArgb(5, 217, 232),
                Location = new Point(0, 0),
                Size = new Size(0, 12)
            };
            barTrack.Controls.Add(barFill);
            this.Controls.Add(barTrack);

            // Space Info
            this.Controls.Add(new Label()
            {
                Text = "Required space: ~480 MB extracted",
                Font = new Font("Segoe UI", 8.2f),
                ForeColor = Color.FromArgb(100, 116, 139),
                Location = new Point(30, 296),
                AutoSize = true
            });

            // Footer Buttons
            cancelButton = new Button()
            {
                Text = "Cancel",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                BackColor = Color.FromArgb(21, 25, 36),
                ForeColor = Color.FromArgb(226, 232, 240),
                FlatStyle = FlatStyle.Flat,
                Location = new Point(282, 326),
                Size = new Size(108, 38),
                Cursor = Cursors.Hand
            };
            cancelButton.FlatAppearance.BorderColor = Color.FromArgb(71, 85, 105);
            cancelButton.FlatAppearance.BorderSize = 1;
            cancelButton.Click += (s, e) => this.Close();
            this.Controls.Add(cancelButton);

            installButton = new Button()
            {
                Text = "INSTALL",
                Font = new Font("Segoe UI", 10, FontStyle.Bold),
                BackColor = Color.FromArgb(252, 238, 10),
                ForeColor = Color.FromArgb(11, 13, 18),
                FlatStyle = FlatStyle.Flat,
                Location = new Point(400, 326),
                Size = new Size(142, 38),
                Cursor = Cursors.Hand
            };
            installButton.FlatAppearance.BorderSize = 0;
            installButton.Click += async (s, e) => await StartInstallation();
            this.Controls.Add(installButton);
        }

        private void SetProgress(int pct, string msg)
        {
            if (pct < 0) pct = 0;
            if (pct > 100) pct = 100;
            int w = (int)((pct / 100.0) * barTrack.Width);
            barFill.Width = w;
            pctLabel.Text = pct + "%";
            if (!string.IsNullOrEmpty(msg)) statusLabel.Text = msg;
        }

        private async Task StartInstallation()
        {
            string installDir = (pathBox.Text ?? "").Trim();
            if (string.IsNullOrEmpty(installDir))
            {
                MessageBox.Show("Please select a valid installation folder.", "Setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            installButton.Enabled = false;
            browseButton.Enabled = false;
            pathBox.Enabled = false;
            desktopCheck.Enabled = false;
            startMenuCheck.Enabled = false;
            cancelButton.Enabled = false;
            SetProgress(6, "Preparing installation directory...");

            try
            {
                bool makeDesktop = desktopCheck.Checked;
                bool makeStart = startMenuCheck.Checked;

                await Task.Run(() =>
                {
                    if (!Directory.Exists(installDir))
                    {
                        Directory.CreateDirectory(installDir);
                    }

                    Invoke(new Action(() => SetProgress(15, "Extracting VIDUIT Launcher files...")));

                    Assembly assembly = Assembly.GetExecutingAssembly();
                    using (Stream stream = assembly.GetManifestResourceStream("app_payload.zip"))
                    {
                        if (stream == null) throw new Exception("Embedded payload missing.");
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
                                if (count % 20 == 0 || count == total)
                                {
                                    int pct = 15 + (int)((count / (float)Math.Max(1, total)) * 75);
                                    Invoke(new Action(() => SetProgress(Math.Min(90, pct), "Installing (" + count + "/" + total + ")...")));
                                }
                            }
                        }
                    }

                    Invoke(new Action(() => SetProgress(94, "Creating shortcuts...")));
                    string exePath = Path.Combine(installDir, "VIDUIT_LAUNCHER.exe");
                    if (makeDesktop) CreateShortcut(exePath, Environment.GetFolderPath(Environment.SpecialFolder.Desktop), "VIDUIT Launcher");
                    if (makeStart) CreateShortcut(exePath, Environment.GetFolderPath(Environment.SpecialFolder.Programs), "VIDUIT Launcher");

                    Invoke(new Action(() => SetProgress(100, "Installation complete!")));
                });

                if (launchCheck.Checked)
                {
                    string targetExe = Path.Combine(installDir, "VIDUIT_LAUNCHER.exe");
                    if (File.Exists(targetExe))
                    {
                        Process.Start(new ProcessStartInfo(targetExe) { WorkingDirectory = installDir });
                    }
                }

                MessageBox.Show("VIDUIT Launcher installed to:\\n" + installDir, "Setup Complete", MessageBoxButtons.OK, MessageBoxIcon.Information);
                this.Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show("Installation Error: " + ex.Message, "Setup Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                installButton.Enabled = true;
                browseButton.Enabled = true;
                pathBox.Enabled = true;
                desktopCheck.Enabled = true;
                startMenuCheck.Enabled = true;
                cancelButton.Enabled = true;
                SetProgress(0, "Installation failed. Please try again.");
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
