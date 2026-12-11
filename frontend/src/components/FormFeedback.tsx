export function FormFeedback({ errors, serverError }: { errors: string[]; serverError: string }) {
  return (
    <>
      {errors.map((error) => <p key={error} className="text-sm text-rose-300">{error}</p>)}
      {serverError && <p role="alert" className="text-sm text-rose-300">{serverError}</p>}
    </>
  );
}
