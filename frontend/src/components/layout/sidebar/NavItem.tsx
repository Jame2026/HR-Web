import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { menuIcon, type MenuItem } from "./desktopNavigation";

interface ItemProps {
  item: MenuItem;
  current: string;
  parent: string;
}

function containsPath(item: MenuItem, path: string): boolean {
  return item.path === path || !!item.children?.some(child => containsPath(child, path));
}

function RowIcon({ label }: Readonly<{ label: string }>) {
  return <i className={`${menuIcon(label)} sidebar-row-icon`} aria-hidden="true" />;
}

function Submenu({ item, current, parent }: Readonly<ItemProps>) {
  const tx = useUiText();
  const id = useId();
  const key = `${parent}/${item.label}`;
  const storageKey = `hrsystem-nav:${key}`;
  const active = containsPath(item, current);
  const [expanded, setExpanded] = useState(() => localStorage.getItem(storageKey) === "1");
  const [closedAt, setClosedAt] = useState("");
  const open = expanded || (active && closedAt !== current);

  function toggle() {
    setClosedAt(open ? current : "");
    setExpanded(!open);
    localStorage.setItem(storageKey, open ? "0" : "1");
  }

  return (
    <>
      <button type="button" className="sidebar-row" aria-expanded={open} aria-controls={id} onClick={toggle}>
        <RowIcon label={item.label} />
        {tx(item.label)}
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
          <path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <div className="sidebar-submenu" id={id} inert={!open}>
        <div>
          {item.children?.map(child => (
            <NavItem key={child.path ?? child.label} item={child} current={current} parent={key} />
          ))}
        </div>
      </div>
    </>
  );
}

export function NavItem(props: Readonly<ItemProps>) {
  const tx = useUiText();
  const { item, current } = props;
  if (item.children) return <Submenu {...props} />;
  if (!item.path) return null;
  return (
    <Link className="sidebar-row" to={item.path} aria-current={item.path === current ? "page" : undefined}>
      <RowIcon label={item.label} />
      {tx(item.label)}
    </Link>
  );
}
