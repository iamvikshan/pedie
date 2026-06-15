import { describe, expect, mock, test } from 'bun:test'
import type { CategoryWithChildren } from '@app-types/product'
import { MobileDrawer } from '@components/layout/mobileDrawer'
import {
  mockFramerMotion,
  mockNextImage,
  mockNextLink,
  mockNextNavigation,
  render,
  screen,
} from '../../utils'

// Mock auth provider
mock.module('@components/auth/authProvider', () => ({
  useAuth: mock(() => ({ user: null, loading: false, profile: null })),
}))

// Mock @teispace/next-themes for ThemeToggle
mock.module('@teispace/next-themes', () => ({
  useTheme: () => ({
    theme: 'light',
    resolvedTheme: 'light',
    setTheme: mock(() => {}),
  }),
}))

mockFramerMotion()
mockNextLink()
mockNextImage()
mockNextNavigation()

// Updated mock data to reflect the new nested categoryTree structure
const mockCategoryTree: CategoryWithChildren[] = [
  {
    id: 'cat-1',
    name: 'Laptops',
    slug: 'laptops',
    description: 'Portable computers',
    image: null,
    is_active: true,
    parent_id: null,
    sort_order: 1,
    created_at: '2023-01-01T00:00:00Z',
    updated_at: '2023-01-01T00:00:00Z',
    children: [
      {
        id: 'sub-1',
        name: 'MacBooks',
        slug: 'macbooks',
        description: null,
        image: null,
        is_active: true,
        parent_id: 'cat-1',
        sort_order: 1,
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z',
      },
    ],
  },
]

const mockBrands = [
  {
    id: 'b-1',
    name: 'Apple',
    slug: 'apple',
    logo: '/brands/apple.png',
    sort_order: 1,
    created_at: '2023-01-01T00:00:00Z',
    updated_at: '2023-01-01T00:00:00Z',
    is_active: true,
    website: 'https://apple.com',
  },
]

const defaultProps = {
  isOpen: true,
  onClose: mock(),
  categoryTree: mockCategoryTree,
  brands: mockBrands,
}

describe('MobileDrawer', () => {
  test('renders top header and close button', async () => {
    render(<MobileDrawer {...defaultProps} />)
    expect(await screen.findByText('Pedie')).toBeInTheDocument()
    expect(screen.getByLabelText('Close drawer')).toBeInTheDocument()
  })

  test('renders Hot Deals banner', async () => {
    render(<MobileDrawer {...defaultProps} />)
    expect(await screen.findByText('Hot Deals')).toBeInTheDocument()
  })

  test('renders top level categories in accordion', async () => {
    render(<MobileDrawer {...defaultProps} />)
    expect(await screen.findByText('Laptops')).toBeInTheDocument()
  })

  test('renders newly added Shop All Categories escape hatch', async () => {
    render(<MobileDrawer {...defaultProps} />)
    expect(
      await screen.findByText('Explore All Categories')
    ).toBeInTheDocument()
  })

  test('renders quick links (Trade In & Repairs)', async () => {
    render(<MobileDrawer {...defaultProps} />)
    expect(await screen.findByText('Trade In')).toBeInTheDocument()
    expect(screen.getByText('Repairs')).toBeInTheDocument()
  })

  test('renders top brands section', async () => {
    render(<MobileDrawer {...defaultProps} />)
    expect(await screen.findByText('Top Brands')).toBeInTheDocument()
    expect(screen.getByAltText('Apple')).toBeInTheDocument()
  })

  test('renders bottom dock with Sign In and ThemeToggle', async () => {
    render(<MobileDrawer {...defaultProps} />)
    expect(await screen.findByText('Sign In')).toBeInTheDocument()
    expect(screen.getByLabelText('Switch to dark mode')).toBeInTheDocument()
  })

  test('does not render when closed', () => {
    render(<MobileDrawer {...defaultProps} isOpen={false} />)
    // The pedie logo from the drawer header shouldn't be found
    expect(screen.queryByText('pedie')).not.toBeInTheDocument()
  })
})
