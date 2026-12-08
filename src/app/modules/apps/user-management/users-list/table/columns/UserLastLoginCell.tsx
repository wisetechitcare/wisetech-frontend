import {FC} from 'react'
import { Badge } from '@/ds/ui/badge'

type Props = {
  last_login?: string
}

const UserLastLoginCell: FC<Props> = ({last_login}) => (
  <Badge variant="secondary">{last_login}</Badge>
)

export {UserLastLoginCell}
