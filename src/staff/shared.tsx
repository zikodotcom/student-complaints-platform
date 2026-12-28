import { createContext, useContext, type ReactNode } from 'react'
import { request, type Role, type Branch, type DirectoryUser, type Institution } from '../api'
import { Field, type Lang } from '../ui'

export const staff = <T,>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST') =>
  request<T>('/api/staff/' + path, { principal: 'staff', method, body })

export type Desk = {
  lang: Lang
  role: Role
  busy: boolean
  members: DirectoryUser[]
  branches: Branch[]
  institutions: Institution[]
  run: (action: (current: () => boolean) => Promise<unknown>, reload?: boolean) => void
}
export const DeskContext = createContext<Desk | null>(null)
export const useDesk = () => useContext(DeskContext)!

export function Save({
  name,
  action,
  onSaved,
  children,
  label,
}: {
  name: string
  onSaved?: () => void
  action: (data: FormData) => Promise<unknown>
  children: ReactNode
  label: string
}) {
  const { run } = useDesk()
  return (
    <form
      data-testid={name}
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        run(async (current) => {
          await action(data)
          if (!current() || !form.isConnected) return
          form.reset()
          onSaved?.()
        })
      }}
    >
      {children}
      <button className="button primary">{label}</button>
    </form>
  )
}

export function TextInput({
  name,
  label,
  multiline,
  value,
  max = 256,
}: {
  name: string
  label: string
  value?: string
  multiline?: boolean
  max?: number
}) {
  return (
    <Field label={label}>
      {multiline ? (
        <textarea defaultValue={value} name={name} required maxLength={max} rows={3} />
      ) : (
        <input defaultValue={value} name={name} required maxLength={max} />
      )}
    </Field>
  )
}
