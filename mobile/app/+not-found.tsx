import { useRouter } from 'expo-router'
import { UnknownRoute } from '../src/navigation/UnknownRoute'

export default function NotFoundScreen() {
  const router = useRouter()
  return <UnknownRoute onHome={() => router.dismissTo('/')} />
}
