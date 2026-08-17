export function createConsoleNotifier() {
  return {
    name: 'console',
    async send(message) {
      console.log(`\n--- NOTIFICATION ---\n${message}\n--------------------\n`);
    },
  };
}
