import logo from '../../assets/patel-logo-light.png'

// Shown for the moment it takes to check the sign-in with the server.
export default function SplashScreen() {
  return (
    <div role="status" aria-live="polite" className="anim-fade flex min-h-screen flex-col items-center justify-center gap-6 bg-page">
      <div className="splash-logo rounded-2xl bg-[#141210] px-6 py-4 shadow-[0_20px_50px_-20px_rgba(22,19,15,0.45)]">
        <img src={logo} alt="Patel Infrastructure" className="h-8 w-auto" />
      </div>
      <span className="splash-bar" aria-hidden="true" />
      <span className="sr-only">Loading GBED Dashboard</span>
    </div>
  )
}
