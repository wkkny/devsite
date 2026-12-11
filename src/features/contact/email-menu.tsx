import { useEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react'
import { Menu } from '@base-ui/react/menu'
import { TbCopy } from 'react-icons/tb'

import { Tooltip } from '@/components/tooltip'
import { mailApp, mailClients, type MailClient } from '@/features/contact/mail-clients'
import { portfolioOwner } from '@/data'

const MENU_LABEL = 'truncate px-2 pt-1.5 pb-1 font-mono text-[11px] text-muted-foreground'
const MENU_ITEM =
  'flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground outline-none select-none pointer-coarse:h-10 data-highlighted:bg-muted data-highlighted:text-foreground'

export type EmailMenuOpenIntent = 'click' | 'first' | 'last'

export type EmailMenuProps = {
  open: boolean
  openOnMount?: EmailMenuOpenIntent | null
  triggerRef: RefObject<HTMLButtonElement | null>
  onOpenChange: (open: boolean) => void
  touchDevice: boolean
  tooltipContent: string
  tooltipDisabled: boolean
  trigger: ReactElement
  notes: ReactNode
  onCopyEmail: () => void
  onSelectClient: (client: MailClient) => void
}

export default function EmailMenu({
  open,
  openOnMount = null,
  triggerRef,
  onOpenChange,
  touchDevice,
  tooltipContent,
  tooltipDisabled,
  trigger,
  notes,
  onCopyEmail,
  onSelectClient,
}: EmailMenuProps) {
  const openedOnMountRef = useRef(false)

  // Replay the initiating open gesture once Menu.Trigger is mounted and registered, so pointer
  // clicks don't race with useDismiss and keyboard opens (ArrowDown/ArrowUp/Enter/Space) run
  // through Base UI's native list navigation, item focus, and Escape focus-return path.
  useEffect(() => {
    if (!openOnMount || openedOnMountRef.current) return
    openedOnMountRef.current = true
    if (openOnMount === 'click') {
      onOpenChange(true)
      return
    }
    const triggerEl = triggerRef.current
    if (!triggerEl) {
      onOpenChange(true)
      return
    }
    triggerEl.focus({ preventScroll: true })
    triggerEl.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: openOnMount === 'last' ? 'ArrowUp' : 'ArrowDown',
        bubbles: true,
        cancelable: true,
      }),
    )
  }, [openOnMount, triggerRef, onOpenChange])

  // Real links, so the client opens straight from the click and no pop-up blocker objects.
  function renderClientLink(client: MailClient, label: string) {
    return (
      <Menu.LinkItem
        key={client.id}
        className={MENU_ITEM}
        closeOnClick
        href={client.href}
        onClick={() => onSelectClient(client)}
        {...(client.id === 'mailto' ? {} : { target: '_blank', rel: 'noreferrer' })}
      >
        <client.Icon aria-hidden="true" className="size-4" />
        {label}
      </Menu.LinkItem>
    )
  }

  return (
    <Menu.Root open={open} onOpenChange={onOpenChange}>
      {/* The pill and any note about it stay together when the row wraps. */}
      <span className="inline-flex max-w-full min-w-0 items-center gap-2">
        {/* While the pill speaks for itself, or the menu is open, the tooltip steps aside. */}
        <Tooltip content={tooltipContent} side="top" disabled={tooltipDisabled}>
          <Menu.Trigger render={trigger} />
        </Tooltip>
        {notes}
      </span>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={6} className="z-50 outline-none">
          {/* Focus goes back to the pill only for keyboard users, so a click leaves no ring behind. */}
          <Menu.Popup
            finalFocus={(closeType) => closeType === 'keyboard'}
            className="min-w-48 origin-(--transform-origin) rounded-lg border border-border bg-background p-1 shadow-lg outline-none transition-[opacity,scale,filter] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:blur-[2px] data-starting-style:scale-95 data-starting-style:opacity-0 data-starting-style:blur-[2px] motion-reduce:transition-none"
          >
            <Menu.Group>
              <Menu.GroupLabel className={MENU_LABEL}>{portfolioOwner.email}</Menu.GroupLabel>
              <Menu.Item className={MENU_ITEM} onClick={onCopyEmail}>
                <TbCopy aria-hidden="true" className="size-4" />
                Copy address
              </Menu.Item>
              {/* On a phone the device's mail app is the only client, so it sits with the copy
                  rather than heading a group of one. */}
              {touchDevice && renderClientLink(mailApp, 'Open mail app')}
            </Menu.Group>
            {!touchDevice && (
              <>
                <Menu.Separator className="mx-1 my-1 h-px bg-border" />
                <Menu.Group>
                  <Menu.GroupLabel className={MENU_LABEL}>Open in</Menu.GroupLabel>
                  {mailClients.map((client) => renderClientLink(client, client.label))}
                </Menu.Group>
              </>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
