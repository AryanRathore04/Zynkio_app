# AppScrollArea - Quick Reference

## Import

```tsx
import { AppScrollArea } from "@/components/ui/AppScrollArea";
```

---

## Basic Usage

### Vertical Scroll

```tsx
<AppScrollArea className="h-[400px]">
  <YourContent />
</AppScrollArea>
```

### Horizontal Scroll

```tsx
<AppScrollArea orientation="horizontal">
  <WideContent />
</AppScrollArea>
```

### Both Directions

```tsx
<AppScrollArea orientation="both" maxHeight={600}>
  <LargeGrid />
</AppScrollArea>
```

---

## Props Reference

| Prop            | Type                                   | Default      | Description                       |
| --------------- | -------------------------------------- | ------------ | --------------------------------- |
| `children`      | `ReactNode`                            | -            | Content to scroll                 |
| `className`     | `string`                               | -            | Additional CSS classes            |
| `orientation`   | `"vertical" \| "horizontal" \| "both"` | `"vertical"` | Scroll direction                  |
| `maxHeight`     | `string \| number`                     | -            | Max height (e.g., "500px" or 500) |
| `maxWidth`      | `string \| number`                     | -            | Max width                         |
| `hideScrollbar` | `boolean`                              | `false`      | Hide scrollbar until hover        |
| `scrollbarSize` | `"thin" \| "default" \| "thick"`       | `"default"`  | Scrollbar thickness               |

---

## Common Patterns

### Modal/Dialog

```tsx
<DialogContent className="max-h-[90vh]">
  <DialogHeader>...</DialogHeader>
  <AppScrollArea maxHeight="calc(90vh - 180px)">
    <form className="space-y-4 pr-2">...</form>
  </AppScrollArea>
  <DialogFooter>...</DialogFooter>
</DialogContent>
```

### Sidebar

```tsx
<AppScrollArea className="flex-1 py-4">
  <nav className="space-y-2 px-4">...</nav>
</AppScrollArea>
```

### Table (Horizontal)

```tsx
<AppScrollArea orientation="horizontal">
  <Table>...</Table>
</AppScrollArea>
```

### Chat Messages

```tsx
<AppScrollArea className="flex-1 p-4">
  <div className="space-y-4">
    {messages.map(...)}
  </div>
</AppScrollArea>
```

### Carousel/Horizontal List

```tsx
<AppScrollArea
  orientation="horizontal"
  scrollbarSize="thin"
  className="pb-2"
>
  <div className="flex gap-4">
    {items.map(...)}
  </div>
</AppScrollArea>
```

---

## Styling Tips

### Set Height

```tsx
// Using className
<AppScrollArea className="h-96">

// Using maxHeight prop
<AppScrollArea maxHeight={400}>
<AppScrollArea maxHeight="calc(100vh - 200px)">
```

### Add Padding

```tsx
// Add padding-right for better spacing
<AppScrollArea className="h-full pr-2">
```

### Full Height

```tsx
<AppScrollArea className="h-screen">
<AppScrollArea className="h-full">
```

---

## Size Variants

```tsx
// Minimal scrollbar (6px)
<AppScrollArea scrollbarSize="thin">

// Standard scrollbar (8px) - default
<AppScrollArea scrollbarSize="default">

// Prominent scrollbar (10px)
<AppScrollArea scrollbarSize="thick">
```

---

## Special Cases

### Auto-hide Scrollbar

```tsx
<AppScrollArea hideScrollbar={true}>
  {/* Scrollbar appears on hover only */}
</AppScrollArea>
```

### Nested Content

```tsx
<AppScrollArea className="h-[600px]">
  <div className="space-y-6 p-4">
    {/* Avoid nesting another AppScrollArea */}
  </div>
</AppScrollArea>
```

---

## Don'ts ❌

```tsx
// ❌ No explicit height = no scroll
<AppScrollArea>
  <Content />
</AppScrollArea>

// ❌ Mixing with overflow classes
<AppScrollArea className="overflow-auto">

// ❌ Nesting scroll areas
<AppScrollArea>
  <AppScrollArea>...</AppScrollArea>
</AppScrollArea>

// ❌ Both maxHeight and h-* class
<AppScrollArea maxHeight={400} className="h-96">
```

---

## Do's ✅

```tsx
// ✅ Set explicit height
<AppScrollArea className="h-[400px]">

// ✅ Use maxHeight for dynamic content
<AppScrollArea maxHeight="calc(100vh - 200px)">

// ✅ Add padding-right for spacing
<AppScrollArea className="h-full pr-2">

// ✅ Use thin scrollbar for subtle UI
<AppScrollArea scrollbarSize="thin">

// ✅ Use orientation for tables
<AppScrollArea orientation="horizontal">
```

---

## Accessibility

- ✅ Keyboard navigation supported
- ✅ Arrow keys, Page Up/Down work
- ✅ Screen reader compatible
- ✅ Touch-friendly on mobile
- ✅ Focus management handled

---

## Browser Support

- ✅ Chrome, Edge, Safari, Firefox
- ✅ Mobile Safari, Chrome Mobile
- ✅ Works with both light and dark mode
- ✅ Respects system preferences

---

## Examples in Codebase

- `VendorMessagesSection.tsx` - Chat list
- `ChatWindow.tsx` - Message area
- `VendorSidebar.tsx` - Navigation
- `CouponsSection.tsx` - Modal form
- `CityExplorer.tsx` - Horizontal carousel
- `SalonSections.tsx` - Horizontal list

---

## Troubleshooting

**No scroll appearing?**

- Check parent has height set
- Verify content is larger than container

**Scrollbar not visible?**

- Check dark/light mode CSS
- Ensure content overflows container

**Layout issues?**

- Set explicit widths
- Add w-full to AppScrollArea
- Add pr-2 to inner content

---

## Performance

- Lightweight wrapper around Radix UI
- No JavaScript-based scrolling
- Native browser scroll performance
- Optimized for 60fps

---

**Created**: January 2026  
**Version**: 1.0.0  
**Status**: ✅ Production Ready
