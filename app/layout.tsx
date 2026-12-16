import '@xyflow/react/dist/style.css'
import './style.css'
export const metadata = {
  title: 'FlowForge · Workflow studio',
  description: 'Build and test branching workflows locally.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
