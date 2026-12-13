"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const COMPACT_MAX = 1600;
const GAP = 20;
const MORE_BTN = 36;

export default function CategoryNav({ categories }) {
  const navRef = useRef(null);
  const listRef = useRef(null);
  const moreRef = useRef(null);
  const [visible, setVisible] = useState(categories.length);
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const compute = () => {
      const nav = navRef.current;
      const list = listRef.current;
      if (!nav || !list || !nav.clientWidth) return;
      const available = nav.clientWidth - MORE_BTN - GAP;
      let used = 0;
      let count = 0;
      for (const li of list.children) {
        const next = used + (count ? GAP : 0) + li.offsetWidth;
        if (next > available) break;
        used = next;
        count += 1;
      }
      setVisible(count);
      setCompact(window.innerWidth < COMPACT_MAX || count < categories.length);
    };

    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, [categories.length]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event) => {
      if (!moreRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const hidden = categories.slice(visible);

  return (
    <nav
      ref={navRef}
      className={`main-header__nav main-menu${compact ? " main-header__nav--compact" : ""}`}
    >
      <ul ref={listRef} className='main-menu__list'>
        {categories.map((category, index) => (
          <li key={category.id} className={index >= visible ? "is-overflow" : undefined}>
            <Link
              href='/categories/[slug]'
              as={`/categories/${category.slug}`}
              prefetch={false}
              className='main-menu__list__item'
            >
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
      {hidden.length > 0 && (
        <div className='nav-more' ref={moreRef}>
          <button
            type='button'
            className='nav-more__btn'
            aria-label='More categories'
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <span className='nav-more__dots' aria-hidden='true'>
              <span></span>
              <span></span>
              <span></span>
            </span>
          </button>
          {open && (
            <div className='profile-dropdown nav-more__menu'>
              {hidden.map((category) => (
                <Link
                  key={category.id}
                  href='/categories/[slug]'
                  as={`/categories/${category.slug}`}
                  prefetch={false}
                  className='dropdown-item'
                  onClick={() => setOpen(false)}
                >
                  {category.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
