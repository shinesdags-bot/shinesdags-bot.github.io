#!/bin/bash
# Adds the permissions Chats needs (photos, camera, mic for voice notes) to the generated native projects.
set -e
cd "$(dirname "$0")"
if [ -d android ]; then
  M=android/app/src/main/AndroidManifest.xml
  for p in RECORD_AUDIO MODIFY_AUDIO_SETTINGS CAMERA READ_MEDIA_IMAGES; do
    grep -q "android.permission.$p\"" $M || sed -i "s#<uses-permission android:name=\"android.permission.INTERNET\" />#<uses-permission android:name=\"android.permission.INTERNET\" />\n    <uses-permission android:name=\"android.permission.$p\" />#" $M
  done
  G=android/app/build.gradle
  sed -i "s/versionCode 1$/versionCode Integer.parseInt(System.getenv('VERSION_CODE') ?: '1')/; s/versionName \"1.0\"$/versionName System.getenv('VERSION_NAME') ?: '1.0'/" $G
  grep -n "RECORD_AUDIO\|CAMERA" $M; grep -n "versionCode\|versionName" $G
fi
if [ -d ios ]; then
  P=ios/App/App/Info.plist
  pb(){ /usr/libexec/PlistBuddy -c "Delete :$1" $P 2>/dev/null || true; /usr/libexec/PlistBuddy -c "Add :$1 string $2" $P; }
  pb NSMicrophoneUsageDescription "Neska Chats uses the microphone to record voice notes."
  pb NSCameraUsageDescription "Neska Chats uses the camera to take photos for chats and status."
  pb NSPhotoLibraryUsageDescription "Neska Chats lets you pick photos to send in chats and status."
  pb NSPhotoLibraryAddUsageDescription "Neska Chats can save photos you receive."
  /usr/libexec/PlistBuddy -c "Print" $P | grep -i usage
fi
