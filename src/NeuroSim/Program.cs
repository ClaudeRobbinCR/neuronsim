using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace NeuroSim
{
    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiFlag);
        // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = (DPI_AWARENESS_CONTEXT)-4
        private static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);

        [STAThread]
        private static void Main()
        {
            try { SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            bool createdNew;
            using (var mutex = new System.Threading.Mutex(true, "NeuroSim.SingleInstance.v1", out createdNew))
            {
                if (!createdNew)
                {
                    MessageBox.Show("NeuroSim is already running.", "NeuroSim",
                        MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                Application.Run(new MainForm());
            }
        }
    }

    internal sealed class MainForm : Form
    {
        private readonly WebView2 _webView = new WebView2();

        public MainForm()
        {
            Text = "NeuroSim — See How Neural Networks Think";
            StartPosition = FormStartPosition.CenterScreen;
            var wa = Screen.PrimaryScreen.WorkingArea;
            int w = Math.Min(1400, Math.Max(980, wa.Width - 40));
            int h = Math.Min(900, Math.Max(680, wa.Height - 40));
            Size = new System.Drawing.Size(w, h);
            MinimumSize = new System.Drawing.Size(980, 640);
            Font = new System.Drawing.Font("Segoe UI", 10f);
            BackColor = System.Drawing.Color.FromArgb(12, 16, 24);

            _webView.Dock = DockStyle.Fill;
            _webView.CreationProperties = null;
            Controls.Add(_webView);
            Load += MainForm_Load;
        }

        private async void MainForm_Load(object sender, EventArgs eventArgs)
        {
            try
            {
                string wwwroot = ExtractWwwroot();

                string userData = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "NeuroSim", "WebView2");
                Directory.CreateDirectory(userData);

                var env = await CoreWebView2Environment.CreateAsync(null, userData);
                await _webView.EnsureCoreWebView2Async(env);

                var core = _webView.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = true;
                core.Settings.AreDefaultContextMenusEnabled = false;

                core.SetVirtualHostNameToFolderMapping(
                    "app.local", wwwroot, CoreWebView2HostResourceAccessKind.Allow);

                _webView.Source = new Uri("https://app.local/index.html");
            }
            catch (WebView2RuntimeNotFoundException)
            {
                MessageBox.Show(
                    "NeuroSim needs the Microsoft Edge WebView2 Runtime, which is included with Windows 10/11 updates.\n\n" +
                    "If this PC does not have it, install the free “Microsoft Edge WebView2 Runtime” once from Microsoft, then launch NeuroSim again.",
                    "NeuroSim — runtime missing", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show("NeuroSim could not start:\n\n" + ex.Message,
                    "NeuroSim", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        }

        /// <summary>
        /// The web UI (wwwroot/*) is embedded in the exe so the deliverable is a
        /// single double-click file. Extract it (fresh every launch; it is tiny)
        /// to LocalAppData and let WebView2 serve it from a virtual host.
        /// </summary>
        private static string ExtractWwwroot()
        {
            string root = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "NeuroSim", "wwwroot");
            Directory.CreateDirectory(root);

            var asm = Assembly.GetExecutingAssembly();
            foreach (string rawName in asm.GetManifestResourceNames())
            {
                string name = rawName.Replace('\\', '/');
                if (!name.StartsWith("wwwroot/", StringComparison.OrdinalIgnoreCase)) continue;
                string relative = name.Substring("wwwroot/".Length);
                if (string.IsNullOrWhiteSpace(relative)) continue;

                string dest = Path.Combine(root, relative.Replace('/', Path.DirectorySeparatorChar));
                string dir = Path.GetDirectoryName(dest);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

                using (var src = asm.GetManifestResourceStream(rawName))
                using (var dst = new FileStream(dest, FileMode.Create, FileAccess.Write))
                {
                    src.CopyTo(dst);
                }
            }
            return root;
        }
    }
}
