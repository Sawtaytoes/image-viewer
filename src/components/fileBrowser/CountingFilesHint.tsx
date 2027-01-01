// Says why folders sorted by "Most files" are still in name order. It sits in a
// bar that is already there, so showing it moves nothing.
const CountingFilesHint = () => (
  <span
    className="flex-none whitespace-nowrap text-sm text-content-muted"
    role="status"
  >
    Counting files…
  </span>
)

export default CountingFilesHint
