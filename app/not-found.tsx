import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";
import { primaryButtonClass } from "@/components/quiz/quiz-theme";

export default function NotFound() {
  return (
    <StatusScreen
      title="We can't find that page"
      message="The link may be old or mistyped. The assessments are all in one place."
    >
      <Link href="/quiz" className={primaryButtonClass}>
        See the assessments
      </Link>
    </StatusScreen>
  );
}
