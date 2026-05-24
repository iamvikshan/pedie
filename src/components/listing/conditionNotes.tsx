import { TbAlertCircle } from 'react-icons/tb'

interface NotesProps {
  notes: string[] | null
}

export function Notes({ notes }: NotesProps) {
  if (!notes || notes.length === 0) return null

  return (
    <div className='mt-4 flex gap-3 rounded-2xl bg-warning-bg p-4 border border-warning/20'>
      <TbAlertCircle className='h-5 w-5 shrink-0 text-warning mt-0.5' />
      <div className='flex flex-col gap-1'>
        <span className='text-sm font-bold text-warning'>Notes</span>
        <ul className='flex flex-col gap-1 list-disc pl-4'>
          {notes.map((note, idx) => (
            <li key={idx} className='text-xs font-medium text-warning/80'>
              {note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
