import { calculateDistance } from "../distance"

describe("calculateDistance", () => {
  it("should calculate distance between two close points correctly", () => {
    // Two points approximately 1km apart in Lima, Peru
    const lat1 = -12.0464
    const lon1 = -77.0428
    const lat2 = -12.121
    const lon2 = -77.0306

    const distance = calculateDistance(lat1, lon1, lat2, lon2)

    // Should be approximately 8.5km (allowing 500m tolerance)
    expect(distance).toBeGreaterThan(8000)
    expect(distance).toBeLessThan(9000)
  })

  it("should return 0 for identical coordinates", () => {
    const lat = -12.121
    const lon = -77.0306

    const distance = calculateDistance(lat, lon, lat, lon)

    expect(distance).toBe(0)
  })

  it("should calculate distance for known coordinates (San Francisco to New York)", () => {
    // San Francisco: 37.7749, -122.4194
    // New York: 40.7128, -74.0060
    const distance = calculateDistance(37.7749, -122.4194, 40.7128, -74.0060)

    // Should be approximately 4139km (allowing 100km tolerance)
    expect(distance).toBeGreaterThan(4039000)
    expect(distance).toBeLessThan(4239000)
  })

  it("should handle negative coordinates correctly", () => {
    // Lima, Peru (southern hemisphere, western hemisphere)
    const lat1 = -12.0464
    const lon1 = -77.0428
    const lat2 = -12.121
    const lon2 = -77.0306

    const distance = calculateDistance(lat1, lon1, lat2, lon2)

    expect(distance).toBeGreaterThan(0)
    expect(typeof distance).toBe("number")
  })
})

