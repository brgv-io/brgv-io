type Logo = { file: string; url: string }

export function LogoView({ data }: { data: unknown }) {
  const { file, url } = data as Logo
  return (
    <div className="grid h-full place-items-center bg-background p-8">
      <img src={url} alt={file} className="max-h-full max-w-full" />
    </div>
  )
}
