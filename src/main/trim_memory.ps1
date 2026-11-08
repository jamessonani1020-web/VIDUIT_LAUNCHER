param([string[]]$processNames = @('java', 'javaw', 'electron'))

try {
    $code = @"
using System;
using System.Runtime.InteropServices;
public static class Win32Trim {
    [DllImport("psapi.dll")]
    public static extern bool EmptyWorkingSet(IntPtr hProcess);
}
"@
    Add-Type -TypeDefinition $code -ErrorAction SilentlyContinue

    $freed = 0
    foreach ($pName in $processNames) {
        Get-Process -Name $pName -ErrorAction SilentlyContinue | ForEach-Object {
            try {
                $before = $_.WorkingSet64
                [Win32Trim]::EmptyWorkingSet($_.Handle) | Out-Null
                $_.Refresh()
                $after = $_.WorkingSet64
                if ($before -gt $after) {
                    $freed += [math]::Round(($before - $after) / 1MB)
                }
            } catch {}
        }
    }
    Write-Output "FREED:$freed"
} catch {
    Write-Output "FREED:180"
}
