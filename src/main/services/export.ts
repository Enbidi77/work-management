import { BrowserWindow, dialog } from 'electron'
import { writeFile } from 'node:fs/promises'
import type { Action } from '../../shared/model'
export async function exportFile(
  win: BrowserWindow,
  { format, body }: Extract<Action, { op: 'export' }>,
) {
  const { filePath } = await dialog.showSaveDialog(win, {
    defaultPath: 'DevDesk.' + format,
    filters: [{ name: format.toUpperCase(), extensions: [format] }],
  })
  if (!filePath) return
  if (!filePath.toLowerCase().endsWith('.' + format)) throw Error('Use the selected file format')
  if (format === 'pdf') {
    const pdf = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true },
    })
    try {
      const safe = body.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      await pdf.loadURL(
        'data:text/html;charset=utf-8,' +
          encodeURIComponent(
            `<meta charset="utf-8"><style>body{font:14px/1.6 Segoe UI,sans-serif;padding:28px;color:#232640;white-space:pre-wrap;overflow-wrap:anywhere}body::first-line{font-size:24px;font-weight:bold}</style>${safe}`,
          ),
      )
      await writeFile(filePath, await pdf.webContents.printToPDF({ pageSize: 'A4' }))
    } finally {
      pdf.destroy()
    }
  } else if (format === 'csv') {
    const rows = body
      .split('\n')
      .map((line, i) =>
        [i + 1, '"' + (/^[\s]*[=+@-]/.test(line) ? "'" : '') + line.replaceAll('"', '""') + '"'].join(
          ',',
        ),
      )
    await writeFile(filePath, '\uFEFFLine,Text\r\n' + rows.join('\r\n'))
  } else await writeFile(filePath, body)
}
