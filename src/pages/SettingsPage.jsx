export default function SettingsPage() {
  return (
    <section className="simple-page">
      <h1>Settings</h1>
      <p>Writing preferences will appear here.</p>
      <button className="ui-button ui-button-primary">
        Save changes
      </button>

      <button className="ui-button ui-button-secondary">
        Cancel
      </button>

      <button
        className="ui-button ui-button-primary"
        disabled
      >
        Save changes
      </button>
    </section>
  );
}
