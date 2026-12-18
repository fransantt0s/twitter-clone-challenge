import { Button } from '../../components/Button'
import { useAuth } from '../auth/useAuth'

export function HomePage() {
  const { logout } = useAuth()
  return (
    <section className="p-4">
      <h1 className="text-xl font-bold">Home</h1>
      <Button variant="outline" onClick={() => void logout()}>
        Log out
      </Button>
    </section>
  )
}
