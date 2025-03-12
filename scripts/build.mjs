// @ts-check
import { exec } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { from, last, mergeMap, switchMap } from 'rxjs';
import svgtofont from 'svgtofont';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const execute = promisify(exec);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_DIR = path.join(__dirname, '../node_modules/ionicons/dist/svg');
const OUTPUT_DIR = path.join(__dirname, '../dist');
const TMP_DIR = path.join(__dirname, '../tmp');

// Remove the tmp directory if it exists
from(fs.rm(TMP_DIR, { recursive: true, force: true })).pipe(
  switchMap(() => fs.readdir(INPUT_DIR)),
  switchMap(fileNames => from(
    fileNames.filter(fileName => !fileName.includes('-sharp')) // Exclude sharp icons
  ).pipe(
    mergeMap(
      async (fileName, index) => {
        const inputFileName = path.join(INPUT_DIR, fileName)
        const outputFileName = path.join(TMP_DIR, fileName)
        await execute([
          `inkscape`,
          `"${inputFileName}"`,
          `--export-filename="${outputFileName}"`,
          `--actions="select-all;object-stroke-to-path;path-flatten;path-simplify;export-do"`
        ].join(' '))
        // Remove <?xml version="1.0" standalone="no"?>
        const content = await fs.readFile(outputFileName, 'utf-8');
        await fs.writeFile(outputFileName, content.replace(/<\?.+\?>/, ''), 'utf-8');

        const percentage = ((index + 1) / fileNames.length * 100).toFixed();
        console.log(`(${percentage}%) Processed: ${fileName}`);
      },
      10
    ),
  )),
  last(),
  switchMap(() => svgtofont({
    src: TMP_DIR,
    dist: OUTPUT_DIR,
    fontName: 'ionicon',
    css: true,
    outSVGReact: false,
    outSVGReactNative: false,
    outSVGPath: false,
    emptyDist: true,
    svgicons2svgfont: {
      normalize: true,
      centerHorizontally: true,
      descent: 70
    }
  }))
).subscribe(() => {
  console.log('Done')
});
