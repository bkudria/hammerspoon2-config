# Security

## Reporting a vulnerability

Please report it privately, through [GitHub's form for this repo](https://github.com/bkudria/hammerspoon2-config/security/advisories/new), and not in a public issue. Say what an attacker could do and how to reproduce it.

This is one person's configuration, looked after in spare time, so there is no promised time for an answer. Only the current `main` gets fixes.

## What counts

The clipboard history matters most: a way to read it without the private key, to have it record what an app marked as private, or to keep it unlocked longer than it should be. So does a link, a file name or a snippet that can run code.

The README says [what the encryption does not protect against](README.md#the-clipboard-history). A flaw in Hammerspoon 2 itself belongs to [its own project](https://github.com/Hammerspoon/Hammerspoon2).
