import react from "react";



/**
 * Login component for user authentication.
 * NOTE : This is a mock login and needs to be updated before production use.
 * @component
 * @example
 * return (
 *   <Login />
 * )
 * @returns {JSX.Element}
 */
function Login() {
  return (
    <div className="login-container">
      <h1>Login</h1>
      <form className="login-form">
        <label htmlFor="username">Username:</label>
        <input type="text" id="username" name="username" required />
        <label htmlFor="password">Password:</label>
        <input type="password" id="password" name="password" required />
        <button type="submit">Login</button>
      </form>
    </div>
  );
}