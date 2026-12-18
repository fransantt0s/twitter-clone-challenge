import { Route, Routes } from 'react-router-dom'

import { AppLayout } from './components/layout/AppLayout'
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'
import { RedirectIfAuthenticated, RequireAuth } from './features/auth/RequireAuth'
import { BookmarksPage } from './features/bookmarks/BookmarksPage'
import { NotificationsPage } from './features/notifications/NotificationsPage'
import { EditProfilePage } from './features/profile/EditProfilePage'
import { FollowListPage } from './features/profile/FollowListPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { SearchPage } from './features/search/SearchPage'
import { HomePage } from './features/tweets/HomePage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<RedirectIfAuthenticated />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/bookmarks" element={<BookmarksPage />} />
          <Route path="/settings/profile" element={<EditProfilePage />} />
          <Route path="/:username" element={<ProfilePage />} />
          <Route path="/:username/followers" element={<FollowListPage kind="followers" />} />
          <Route path="/:username/following" element={<FollowListPage kind="following" />} />
        </Route>
      </Route>
    </Routes>
  )
}
