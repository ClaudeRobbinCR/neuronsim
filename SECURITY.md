# Security Policy

## Supported versions

NeuroSim is a small offline learning app. Security fixes are applied to the
latest release on the default branch.

| Version | Supported |
| ------- | --------- |
| 1.x     | Yes       |

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's
private vulnerability reporting:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Include steps to reproduce, the affected version, and the impact.

You can expect an acknowledgement within a few days. If the report is valid,
we will prepare a fix and credit you in the release notes unless you prefer to
remain anonymous.

## Scope and design notes

- The web version has no server component, no analytics, and no network calls.
  It runs from local files.
- The desktop shell embeds the same web UI in WebView2, disables DevTools,
  the status bar, and default context menus, and loads only local files from
  a virtual `app.local` host mapped to the extracted folder.
- The app stores only mission completion flags in `localStorage`. It does not
  collect personal data.
- Build-time dependencies are limited to the .NET SDK, the WebView2 NuGet
  package, and the .NET Framework reference assemblies. There are no runtime
  JavaScript dependencies.
