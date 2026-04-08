'use strict';

const express = require('express');
const multer = require('multer');
const path = require('path');
const Diff = require('diff');

const app = express();
const PORT = process.env.PORT || 3000;

// Use memory storage so uploaded file content is available as a Buffer
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB per file
});

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, 'public')));

/**
 * POST /compare
 * Expects two file fields: "file1" and "file2".
 * Returns a JSON response containing the unified diff and per-line diff parts.
 */
app.post('/compare', upload.fields([{ name: 'file1', maxCount: 1 }, { name: 'file2', maxCount: 1 }]), (req, res) => {
  if (!req.files || !req.files.file1 || !req.files.file2) {
    return res.status(400).json({ error: 'Please upload both files.' });
  }

  const file1Content = req.files.file1[0].buffer.toString('utf8');
  const file2Content = req.files.file2[0].buffer.toString('utf8');
  const file1Name = req.files.file1[0].originalname;
  const file2Name = req.files.file2[0].originalname;

  // Generate a line-by-line diff
  const diffLines = Diff.diffLines(file1Content, file2Content);

  // Generate a unified diff patch for display
  const patch = Diff.createPatch(
    `${file1Name} → ${file2Name}`,
    file1Content,
    file2Content,
    file1Name,
    file2Name
  );

  // Count changes
  const additions = diffLines.filter((part) => part.added).reduce((sum, part) => sum + part.count, 0);
  const deletions = diffLines.filter((part) => part.removed).reduce((sum, part) => sum + part.count, 0);

  return res.json({
    file1Name,
    file2Name,
    additions,
    deletions,
    diffLines: diffLines.map((part) => ({
      value: part.value,
      added: part.added || false,
      removed: part.removed || false,
    })),
    patch,
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`File comparison server running at http://localhost:${PORT}`);
  });
}

module.exports = app;

