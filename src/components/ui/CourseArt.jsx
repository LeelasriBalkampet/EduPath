const positions={Computing:"0% 0%",Mathematics:"50% 0%",Science:"100% 0%",Business:"0% 100%",Languages:"50% 100%",Other:"100% 100%"};
export default function CourseArt({category,className=""}){return <div aria-hidden="true" className={"course-art "+className} style={{backgroundPosition:positions[category]||positions.Other}}/>}
