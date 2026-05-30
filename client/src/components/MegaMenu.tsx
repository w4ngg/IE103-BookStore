'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ChevronRight, BookOpen, Layers } from 'lucide-react';
import api from '@/lib/api';

interface Category {
  _id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  children?: Category[];
}

export default function MegaMenu({ initialCategories = [] }: { initialCategories?: Category[] }) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [isOpen, setIsOpen] = useState(false);
  const [activeParent, setActiveParent] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (initialCategories.length > 0) return;
    api.get('/categories').then(r => setCategories(r.data || [])).catch(() => {});
  }, [initialCategories.length]);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setActiveParent(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
      setActiveParent(null);
    }, 200);
  };

  if (categories.length === 0) return null;

  const activeCategory = categories.find(c => c._id === activeParent);

  return (
    <div ref={menuRef} style={{ position: 'relative' }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}>

      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '8px 14px', borderRadius: 10,
          background: isOpen ? 'var(--bg-hover)' : 'transparent',
          border: '1px solid transparent',
          borderColor: isOpen ? 'var(--border-hover)' : 'transparent',
          color: 'var(--text-primary)', fontSize: 14, fontWeight: 600,
          cursor: 'pointer', transition: 'all 0.2s', whiteSpace: 'nowrap',
        }}>
        <Layers size={16} style={{ color: 'var(--accent)' }} />
        Danh mục
      </button>

      {/* Mega Menu Dropdown */}
      {isOpen && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, marginTop: 8,
          display: 'flex',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-hover)',
          borderRadius: 16,
          boxShadow: '0 25px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.03)',
          overflow: 'hidden',
          zIndex: 999,
          animation: 'fadeIn 0.2s ease',
        }}>
          {/* Left Column: Parent Categories */}
          <div style={{
            width: 240, padding: '12px 8px',
            borderRight: '1px solid var(--border)',
            maxHeight: 480, overflowY: 'auto',
          }}>
            <p style={{
              fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
              textTransform: 'uppercase', letterSpacing: '0.08em',
              padding: '8px 12px', marginBottom: 4,
            }}>
              Tất cả danh mục
            </p>
            {categories.map(cat => (
              <div key={cat._id}
                onMouseEnter={() => setActiveParent(cat._id)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                  transition: 'all 0.15s',
                  background: activeParent === cat._id ? 'var(--bg-hover)' : 'transparent',
                }}>
                <Link href={`/category/${cat.slug}`} onClick={() => setIsOpen(false)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    textDecoration: 'none', flex: 1,
                    color: activeParent === cat._id ? 'var(--accent)' : 'var(--text-primary)',
                    fontWeight: activeParent === cat._id ? 600 : 500, fontSize: 14,
                  }}>
                  {cat.imageUrl ? (
                    <img src={cat.imageUrl} alt={cat.name}
                      style={{ width: 28, height: 28, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
                  ) : (
                    <div style={{
                      width: 28, height: 28, borderRadius: 8, flexShrink: 0,
                      background: activeParent === cat._id
                        ? 'linear-gradient(135deg, var(--accent), #e040fb)'
                        : 'var(--bg-secondary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'all 0.2s',
                    }}>
                      <BookOpen size={14} color={activeParent === cat._id ? 'white' : 'var(--text-muted)'} />
                    </div>
                  )}
                  {cat.name}
                </Link>
                {cat.children && cat.children.length > 0 && (
                  <ChevronRight size={14} style={{
                    color: activeParent === cat._id ? 'var(--accent)' : 'var(--text-muted)',
                    transition: 'color 0.15s', flexShrink: 0,
                  }} />
                )}
              </div>
            ))}
          </div>

          {/* Right Column: Children of active parent */}
          <div style={{
            width: activeCategory?.children?.length ? 320 : 0,
            padding: activeCategory?.children?.length ? '12px 16px' : 0,
            overflow: 'hidden',
            transition: 'width 0.25s ease, padding 0.25s ease',
            maxHeight: 480, overflowY: 'auto',
          }}>
            {activeCategory && activeCategory.children && activeCategory.children.length > 0 && (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 4px', marginBottom: 8,
                }}>
                  <div style={{
                    width: 4, height: 20, borderRadius: 2,
                    background: 'linear-gradient(180deg, var(--accent), #e040fb)',
                  }} />
                  <p style={{
                    fontSize: 15, fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}>
                    {activeCategory.name}
                  </p>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: 6,
                }}>
                  {activeCategory.children.map(child => (
                    <Link key={child._id} href={`/category/${child.slug}`}
                      onClick={() => setIsOpen(false)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '10px 12px', borderRadius: 10,
                        textDecoration: 'none', fontSize: 13, fontWeight: 500,
                        color: 'var(--text-secondary)',
                        transition: 'all 0.15s',
                        background: 'transparent',
                      }}
                      onMouseEnter={e => {
                        (e.target as HTMLElement).style.background = 'var(--bg-hover)';
                        (e.target as HTMLElement).style.color = 'var(--accent)';
                      }}
                      onMouseLeave={e => {
                        (e.target as HTMLElement).style.background = 'transparent';
                        (e.target as HTMLElement).style.color = 'var(--text-secondary)';
                      }}>
                      <span style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: 'var(--border-hover)', flexShrink: 0,
                      }} />
                      {child.name}
                    </Link>
                  ))}
                </div>

                {/* View All Link */}
                <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
                  <Link href={`/category/${activeCategory.slug}`} onClick={() => setIsOpen(false)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      color: 'var(--accent)', fontSize: 13, fontWeight: 600,
                      textDecoration: 'none',
                    }}>
                    Xem tất cả {activeCategory.name}
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
