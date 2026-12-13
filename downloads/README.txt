HORNET download artifacts live here.

Run  ..\build-downloads.ps1  from the repository root to generate:

  HORNET-Core-1.0.0-setup.exe
  HORNET-Core-1.0.0-portable.exe
  SHA256SUMS.txt
  VERSION.txt

The site checks for these files on load. If they are missing it shows
"BUILD NOT FOUND" instead of linking to a broken download.
