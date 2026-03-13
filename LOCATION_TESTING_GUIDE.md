# Location Functionality Testing Guide

## Quick Test Checklist

### Part 1: Manual Input Bug Fix

#### Test 1: Clear and Type New Location

1. Navigate to home page
2. Wait for auto-detected location to appear
3. **Click in location input field**
4. **Select all text (Ctrl+A) and delete**
5. ✅ **Expected**: Input should be empty and stay empty
6. **Type a new city name** (e.g., "Mumbai")
7. ✅ **Expected**: Text should appear without being reset

**Previous Bug**: Text would reappear after deletion
**Fixed**: User can now fully clear and type freely

---

#### Test 2: Edit Existing Location

1. Location field shows "Bangalore, Karnataka"
2. **Click at the end of the text**
3. **Backspace to remove ", Karnataka"**
4. **Type ", India"**
5. ✅ **Expected**: Changes should persist without reverting

---

#### Test 3: Auto-Detection Doesn't Override User Input

1. Manually type "Delhi" in location field
2. Navigate to another page and come back
3. ✅ **Expected**: Should still show "Delhi" (your manual input)
4. ❌ **Should NOT**: Revert to auto-detected location

---

### Part 2: Location Normalization

#### Test 4: City/State Format

1. **Click "Use Current Location" button**
2. ✅ **Expected**: Location shows as "City, State" format
   - Example: "Bangalore, Karnataka"
   - NOT: "123 Street Name, Bangalore, Karnataka, 560001"

---

### Part 3: Smart Location Search

#### Test 5: Search by Area Name

1. Type "Indiranagar" in location field
2. Add a service (e.g., "haircut")
3. Click **Search**
4. ✅ **Expected**: Shows shops in Indiranagar area
5. Check results have `businessAddress.area = "Indiranagar"`

---

#### Test 6: Search by City Name

1. Clear location field
2. Type "Bangalore" (city name)
3. Click **Search**
4. ✅ **Expected**: Shows ALL shops in Bangalore
5. Should match shops with:
   - `businessAddress.city = "Bangalore"` OR
   - `businessAddress.area` containing "Bangalore"

---

#### Test 7: Search by State Name

1. Clear location field
2. Type "Karnataka" (state name)
3. Click **Search**
4. ✅ **Expected**: Shows ALL shops in Karnataka state
5. Should include shops from all cities in Karnataka

---

#### Test 8: Partial Matching

1. Type "Bangal" (incomplete)
2. Click **Search**
3. ✅ **Expected**: Should find "Bangalore" shops
4. Partial text matching should work

---

### Part 4: UX Behavior

#### Test 9: No Flickering

1. Focus on location input
2. Type slowly: "M" ... "u" ... "m" ... "b" ... "a" ... "i"
3. ✅ **Expected**: No flickering or text jumping
4. Each character should appear smoothly

---

#### Test 10: Popular Locations Dropdown

1. Click on location field
2. ✅ **Expected**: Popover shows "Use Current Location" button
3. ✅ **Expected**: List of popular locations appears
4. Click any location (e.g., "Mumbai, Maharashtra")
5. ✅ **Expected**: Input fills with clicked location
6. ✅ **Expected**: Popover closes
7. Try to clear - should work without refill

---

### Part 5: Mobile Testing

#### Test 11: Mobile Input

1. Open on mobile device or responsive mode (< 768px)
2. Location field should be visible in mobile layout
3. **Tap location field and type**
4. ✅ **Expected**: No auto-refill while typing
5. **Tap "Use location" button** (navigation icon)
6. ✅ **Expected**: Auto-detects and shows city/state

---

### Part 6: Edge Cases

#### Test 12: Empty Search

1. Leave location field empty
2. Add service (e.g., "spa")
3. Click **Search**
4. ✅ **Expected**: Shows all shops (no location filter)

---

#### Test 13: Invalid Location

1. Type gibberish: "xyzabc123"
2. Click **Search**
3. ✅ **Expected**: Either no results OR all results (graceful fallback)
4. ❌ **Should NOT**: Crash or show error

---

#### Test 14: Special Characters

1. Type location with special chars: "São Paulo"
2. Click **Search**
3. ✅ **Expected**: Handled gracefully (escaped properly)
4. No JavaScript errors in console

---

#### Test 15: Very Long Input

1. Type very long location name (100+ characters)
2. Click **Search**
3. ✅ **Expected**: Truncated to 100 chars (server validation)
4. No errors

---

## Browser Console Checks

Open browser console (F12) and look for:

### Good Signs ✅

- `[useUserLocation] Setting manual location: { lat, lng }`
- `[Salons] API request: { city: "Bangalore", ... }`
- `Salon search pipeline match stage`
- No red error messages

### Bad Signs ❌

- Repeated "Fetching location" messages (infinite loop)
- TypeScript errors
- Unhandled promise rejections
- ReDoS warnings

---

## Performance Tests

#### Test 16: Load Time

1. Navigate to home page
2. **Measure time until location appears**
3. ✅ **Expected**: < 2 seconds
4. Check: Page should NOT wait for location to render content

---

#### Test 17: Search Speed

1. Type "Bangalore" and search
2. **Measure time until results appear**
3. ✅ **Expected**: < 3 seconds for 50 results
4. Check Network tab - should be single API call

---

## Database Verification

### Check MongoDB Indexes

```javascript
db.vendors.getIndexes();
```

Should have:

- `businessAddress.city: "text"`
- `businessAddress.state: "text"`
- `businessAddress.area: "text"` (if available)

---

## API Testing

### Test Reverse Geocoding API

```bash
curl "http://localhost:3000/api/geocoding/reverse?lat=12.9716&lng=77.5946"
```

Expected response:

```json
{
  "success": true,
  "data": {
    "locationName": "Bangalore, Karnataka",
    "city": "Bangalore",
    "state": "Karnataka",
    "coordinates": {
      "latitude": 12.9716,
      "longitude": 77.5946
    }
  }
}
```

### Test Salon Search API

```bash
curl -X POST http://localhost:3000/api/search/salons \\
  -H "Content-Type: application/json" \\
  -d '{ "city": "Bangalore", "limit": 5 }'
```

Expected: Returns salons matching Bangalore in area/city/state

---

## Regression Tests

Make sure existing features still work:

- [ ] Service search (e.g., "haircut", "spa")
- [ ] Rating filter (e.g., min 4 stars)
- [ ] Price range filter
- [ ] Distance-based sorting (when coords provided)
- [ ] Pagination
- [ ] Mobile responsive layout
- [ ] Popular locations dropdown

---

## Final Acceptance Criteria

✅ **All 17 tests pass**
✅ **No console errors**
✅ **Load time < 2 seconds**
✅ **Search time < 3 seconds**
✅ **Works on mobile + desktop**
✅ **Manual input fully functional**
✅ **Smart location search working**

---

## Troubleshooting

### Issue: Location keeps refilling

**Solution**: Check that `setUserHasEditedLocation(true)` is called in all input handlers

### Issue: No search results for valid city

**Solution**: Check vendor documents have `businessAddress.city` field populated

### Issue: Partial matching not working

**Solution**: Verify regex escaping in `geolocation-service.ts`

### Issue: Slow searches

**Solution**: Add MongoDB indexes on location fields

---

## Next Steps After Testing

1. Monitor error rates in production
2. Track search success rate by location
3. A/B test location UI variations
4. Gather user feedback on search relevance
5. Optimize based on most-searched locations

---

**Remember**: The goal is ZERO input bugs and SMART location matching! 🎯
