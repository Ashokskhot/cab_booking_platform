// Global test setup for @cab-booking/driver-app.
// Prevent @expo/vector-icons from triggering async Font.loadAsync() setState updates
// after a test finishes (which causes overlapping act() errors in React 19 + RNTL).
jest.mock('expo-font', () => ({
  isLoaded: jest.fn(() => true),
  isLoading: jest.fn(() => false),
  loadAsync: jest.fn(() => Promise.resolve()),
}));
