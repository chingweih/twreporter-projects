import type { Context, Lists } from './generated/keystone/types'

export const isAuthenticated = ({
  session,
}: {
  session?: Context['session']
}) => Boolean(session)

export const authenticatedAccess =
  isAuthenticated satisfies Lists.Graph['access']
