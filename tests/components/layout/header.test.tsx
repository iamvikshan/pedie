import { describe, expect, mock, test } from 'bun:test'
import React from 'react'
import { mockFramerMotion, mockNextModules, render, screen } from '../../utils'

// Mock auth provider
mock.module('@components/auth/authProvider', () => ({
  useAuth: mock(() => ({ user: null, loading: false, profile: null })),
}))

// Mock useScrollDirection
mock.module('@/hooks/useScrollDirection', () => ({
  useScrollDirection: mock(() => 'up'),
}))

// Mock next-themes for ThemeToggle
mock.module('next-themes', () => ({
  useTheme: () => ({
    theme: 'light',
    resolvedTheme: 'light',
    setTheme: mock(() => {}),
  }),
}))

// Mock UserMenu
mock.module('@components/auth/userMenu', () => ({
  UserMenu: () =>
    React.createElement('div', { 'data-testid': 'user-menu' }, 'UserMenu'),
}))

// Mock SearchBar
mock.module('@components/layout/searchBar', () => ({
  SearchBar: ({ defaultExpanded }: { defaultExpanded?: boolean }) =>
    React.createElement(
      'div',
      { 'data-testid': 'search-bar', 'data-expanded': defaultExpanded },
      'SearchBar'
    ),
}))

// Mock CategoryNav
mock.module('@components/layout/categoryNav', () => ({
  CategoryNav: () =>
    React.createElement(
      'div',
      { 'data-testid': 'category-nav' },
      'CategoryNav'
    ),
}))

// UPDATED: Replaced MobileNav and SidebarPanel mocks with MobileMenuController
mock.module('@components/layout/mobileMenuController', () => ({
  MobileMenuTrigger: () =>
    React.createElement(
      'div',
      { 'data-testid': 'mobile-menu-trigger' },
      'MobileMenuTrigger'
    ),
  MobileMenuRoot: () =>
    React.createElement(
      'div',
      { 'data-testid': 'mobile-menu-root' },
      'MobileMenuRoot'
    ),
}))

// Mock HeaderActions (Since it's a new Client Component island)
mock.module('@components/layout/headerActions', () => ({
  HeaderActions: () =>
    React.createElement(
      'div',
      { 'data-testid': 'header-actions' },
      'HeaderActions'
    ),
}))

// Mock HeaderScrollWrapper (Since it's a new Client Component island)
mock.module('@components/layout/headerScrollWrapper', () => ({
  HeaderScrollWrapper: ({ children }: { children: React.ReactNode }) =>
    React.createElement(
      'div',
      { 'data-testid': 'header-scroll-wrapper' },
      children
    ),
}))

mockFramerMotion()
mockNextModules()

// Import after mocks
const { Header } = await import('@components/layout/header')

describe('Header', () => {
  test('renders pedie logo', () => {
    render(<Header />)
    expect(screen.getByText('pedie')).toBeInTheDocument()
  })

  test('renders Deals link in Row 2', () => {
    render(<Header />)
    expect(screen.getByText('Deals')).toBeInTheDocument()
  })

  test('renders SearchBar component', () => {
    render(<Header />)
    expect(screen.getAllByTestId('search-bar').length).toBeGreaterThanOrEqual(1)
  })

  test('renders CategoryNav component', () => {
    render(<Header />)
    expect(screen.getByTestId('category-nav')).toBeInTheDocument()
  })

  // UPDATED: Check for the new Mobile Menu Trigger
  test('renders MobileMenuTrigger component', () => {
    render(<Header />)
    expect(screen.getByTestId('mobile-menu-trigger')).toBeInTheDocument()
  })

  // UPDATED: Check for the new Mobile Menu Root (which lazy loads the drawer)
  test('renders MobileMenuRoot component', () => {
    render(<Header />)
    expect(screen.getByTestId('mobile-menu-root')).toBeInTheDocument()
  })

  // UPDATED: Check for the new Header Actions Island
  test('renders HeaderActions component', () => {
    render(<Header />)
    expect(screen.getByTestId('header-actions')).toBeInTheDocument()
  })
})
