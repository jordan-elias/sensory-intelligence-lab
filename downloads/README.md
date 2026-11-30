# downloads/

`sil-android.apk` is the Android file that the "Get the app" page (/app/) offers. It is not in the repository until you add it.

1. GitHub > Actions > "Android test APK" > Run workflow. Download the `sil-test-apk` artifact and unzip it.
2. Rename the file to `sil-android.apk` and put it in this folder.
3. Commit it and deploy as usual. Until the file exists, the page shows "not ready yet" instead of a broken link.

A file from that workflow is signed with a throw-away debug key: fine for testers, but each new build must be installed after removing the old one. For a public link that updates cleanly, build once with your own key (see docs/android-your-steps.md) and always sign with that same key.
The file is kept out of the Android app itself.
