import {FC} from 'react'
import { Badge } from '@/ds/ui/badge'

type Props = {
  two_steps?: boolean
}

const UserTwoStepsCell: FC<Props> = ({two_steps}) => (
  <>{two_steps && <Badge variant="success">Enabled</Badge>}</>
)

export {UserTwoStepsCell}
