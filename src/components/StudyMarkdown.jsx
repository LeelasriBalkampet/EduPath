import ReactMarkdown from "react-markdown";
import { normalizeStudyMath, studyRemarkPlugins, studyRehypePlugins } from "../utils/studyMath";
import "katex/dist/katex.min.css";

export default function StudyMarkdown({ children }) {
  return (
    <ReactMarkdown
      remarkPlugins={studyRemarkPlugins}
      rehypePlugins={studyRehypePlugins}
      skipHtml
      components={{ a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" /> }}
    >
      {normalizeStudyMath(children)}
    </ReactMarkdown>
  );
}
