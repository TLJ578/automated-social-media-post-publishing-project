/**
 * audio_merge.js
 * Utility for merging multiple audio files into a single mp3 using FFmpeg.
 * Used by agent_composer when it needs a pre-merged audio track.
 *
 * Prerequisites: FFmpeg installed and available on PATH.
 */

'use strict';

const fs   = require('fs');
const path = require('path');
const { execSync } = require('child_process');

/**
 * Merge an ordered list of mp3 files into one output file.
 * @param {string[]} inputFiles  Ordered list of audio file paths
 * @param {string}   outPath     Destination file path (mp3)
 * @returns {string}             outPath (for chaining)
 */
function merge(inputFiles, outPath) {
  if (!inputFiles || inputFiles.length === 0) {
    throw new Error('[audio_merge] inputFiles list is empty');
  }

  if (inputFiles.length === 1) {
    fs.copyFileSync(inputFiles[0], outPath);
    return outPath;
  }

  const listFile = outPath + '_merge_list.txt';
  const lines    = inputFiles.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n');
  fs.writeFileSync(listFile, lines, 'utf-8');

  try {
    execSync(
      `ffmpeg -y -f concat -safe 0 -i "${listFile}" -c copy "${outPath}"`,
      { stdio: 'inherit' }
    );
  } finally {
    try { fs.unlinkSync(listFile); } catch { /* non-fatal */ }
  }

  return outPath;
}

/**
 * Get audio duration in seconds using ffprobe.
 * Returns 0 if ffprobe is unavailable or the file cannot be read.
 * @param {string} filePath
 * @returns {number}
 */
function getDuration(filePath) {
  try {
    const out = execSync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`,
      { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }
    );
    return parseFloat(out.trim()) || 0;
  } catch {
    return 0;
  }
}

module.exports = { merge, getDuration };
