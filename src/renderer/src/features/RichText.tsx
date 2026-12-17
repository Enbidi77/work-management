import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import Image from '@tiptap/extension-image'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { createLowlight, common } from 'lowlight'
import delphi from 'highlight.js/lib/languages/delphi'
import powershell from 'highlight.js/lib/languages/powershell'
import DOMPurify from 'dompurify'
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListChecks,
  Table,
  ImagePlus,
  Code2,
  Link2,
  Undo,
} from 'lucide-react'
import { useState } from 'react'
import { run } from '@/lib/state'
import { toast } from 'sonner'
const lowlight = createLowlight({ ...common, delphi, powershell })
export function RichText({ body, change }: { body: string; change: (v: string) => void }) {
  const [link, set] = useState(false),
    [url, value] = useState('')
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ codeBlock: false, link: { openOnClick: false, protocols: ['https'] } }),
      TableKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      Image.configure({ allowBase64: true }),
      CodeBlockLowlight.configure({ lowlight }),
    ],
    content: DOMPurify.sanitize(body, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['style', 'form'],
      FORBID_ATTR: ['style'],
    }),
    onUpdate: ({ editor }) => change(editor.getHTML()),
    editorProps: {
      handleClick(_view, _pos, e) {
        const a = (e.target as Element).closest('a')
        if (!a) return false
        e.preventDefault()
        void run({ op: 'url', href: a.href })
        return true
      },
      transformPastedHTML: (html) => DOMPurify.sanitize(html, { USE_PROFILES: { html: true } }),
    },
  })
  if (!editor) return null
  const chain = () => editor.chain().focus()
  return (
    <div className="rich">
      <div className="row wrap tools">
        {(
          [
            ['Bold', Bold, () => chain().toggleBold().run()],
            ['Italic', Italic, () => chain().toggleItalic().run()],
            ['Heading', Heading2, () => chain().toggleHeading({ level: 2 }).run()],
            ['Bullet list', List, () => chain().toggleBulletList().run()],
            ['Checklist', ListChecks, () => chain().toggleTaskList().run()],
            ['Code block', Code2, () => chain().toggleCodeBlock().run()],
            ['Insert table', Table, () => chain().insertTable({ rows: 3, cols: 3 }).run()],
            ['Link', Link2, () => set(!link)],
            [
              'Image',
              ImagePlus,
              async () => {
                const src = await window.desk.pick('image')
                if (src) chain().setImage({ src }).run()
              },
            ],
            ['Undo', Undo, () => chain().undo().run()],
          ] as const
        ).map(([title, Icon, fn]) => (
          <button type="button" title={title} key={title} onClick={() => fn()}>
            <Icon />
          </button>
        ))}
      </div>
      {link && (
        <div className="row">
          <input placeholder="https://" value={url} onChange={(e) => value(e.target.value)} />
          <button
            type="button"
            onClick={() => {
              if (!/^https?:\/\//i.test(url)) return toast.error('Use an HTTP or HTTPS URL')
              chain().extendMarkRange('link').setLink({ href: url }).run()
              set(false)
            }}
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => {
              chain().unsetLink().run()
              set(false)
            }}
          >
            Unlink
          </button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  )
}
