// @vitest-environment jsdom
import { render, fireEvent } from '@testing-library/react'
import { it, expect, vi } from 'vitest'
import { Button } from '../../src/renderer/src/components/ui/button'
it('provides an accessible button and respects the disabled state', () => {
  const onClick = vi.fn()
  const { getByRole, rerender } = render(<Button onClick={onClick}>Save</Button>)
  fireEvent.click(getByRole('button', { name: 'Save' }))
  rerender(
    <Button disabled onClick={onClick}>
      Save
    </Button>,
  )
  fireEvent.click(getByRole('button', { name: 'Save' }))
  expect(onClick).toHaveBeenCalledOnce()
})
