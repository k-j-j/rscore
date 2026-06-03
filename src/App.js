import React, { useEffect, useMemo, useState } from "react";
import {
  ref,
  push,
  set,
  onValue,
  remove,
  update,
} from "firebase/database";
import { db } from "./firebase";

function App() {
  const emptyForm = {
    className: "",
    studentNo: "",
    name: "",
    korean: "",
    english: "",
    math: "",
  };

  const [form, setForm] = useState(emptyForm);
  const [students, setStudents] = useState([]);

  const [editId, setEditId] = useState(null);

  const [searchText, setSearchText] = useState("");
  const [gradeFilter, setGradeFilter] = useState("ALL");
  const [sortType, setSortType] = useState("createdAtDesc");

  const getGrade = (avg) => {
    if (avg >= 90) return "A";
    if (avg >= 80) return "B";
    if (avg >= 70) return "C";
    if (avg >= 60) return "D";
    return "F";
  };

  const calculateScore = (koreanValue, englishValue, mathValue) => {
    const korean = Number(koreanValue);
    const english = Number(englishValue);
    const math = Number(mathValue);

    const total = korean + english + math;
    const avg = total / 3;
    const grade = getGrade(avg);

    return {
      total,
      avg: Number(avg.toFixed(2)),
      grade,
    };
  };

  const onChange = (e) => {
    const { name, value } = e.target;

    setForm({
      ...form,
      [name]: value,
    });
  };

  const validateForm = () => {
    if (
      !form.className ||
      !form.studentNo ||
      !form.name ||
      form.korean === "" ||
      form.english === "" ||
      form.math === ""
    ) {
      alert("모든 값을 입력하세요.");
      return false;
    }

    const korean = Number(form.korean);
    const english = Number(form.english);
    const math = Number(form.math);

    if (
      korean < 0 ||
      korean > 100 ||
      english < 0 ||
      english > 100 ||
      math < 0 ||
      math > 100
    ) {
      alert("점수는 0~100 사이로 입력하세요.");
      return false;
    }

    return true;
  };

  const onSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    const korean = Number(form.korean);
    const english = Number(form.english);
    const math = Number(form.math);

    const { total, avg, grade } = calculateScore(korean, english, math);

    if (editId) {
      await update(ref(db, "rscore/" + editId), {
        className: form.className,
        studentNo: form.studentNo,
        name: form.name,
        korean,
        english,
        math,
        total,
        avg,
        grade,
        updatedAt: Date.now(),
      });

      alert("수정되었습니다.");
      setEditId(null);
    } else {
      const newStudentRef = push(ref(db, "rscore"));

      await set(newStudentRef, {
        id: newStudentRef.key,
        className: form.className,
        studentNo: form.studentNo,
        name: form.name,
        korean,
        english,
        math,
        total,
        avg,
        grade,
        createdAt: Date.now(),
      });

      alert("저장되었습니다.");
    }

    setForm(emptyForm);
  };

  const onEdit = (student) => {
    setEditId(student.id);

    setForm({
      className: student.className,
      studentNo: student.studentNo,
      name: student.name,
      korean: student.korean,
      english: student.english,
      math: student.math,
    });
  };

  const onCancelEdit = () => {
    setEditId(null);
    setForm(emptyForm);
  };

  const onDelete = async (id) => {
    if (!window.confirm("삭제하시겠습니까?")) return;

    await remove(ref(db, "rscore/" + id));
  };

  useEffect(() => {
    const scoresRef = ref(db, "rscore");

    const unsubscribe = onValue(scoresRef, (snapshot) => {
      const data = snapshot.val();

      if (data) {
        const list = Object.values(data);
        setStudents(list);
      } else {
        setStudents([]);
      }
    });

    return () => unsubscribe();
  }, []);

  const filteredStudents = useMemo(() => {
    let list = [...students];

    if (searchText.trim()) {
      const keyword = searchText.toLowerCase();

      list = list.filter(
        (student) =>
          student.className.toLowerCase().includes(keyword) ||
          student.studentNo.toLowerCase().includes(keyword) ||
          student.name.toLowerCase().includes(keyword)
      );
    }

    if (gradeFilter !== "ALL") {
      list = list.filter((student) => student.grade === gradeFilter);
    }

    if (sortType === "createdAtDesc") {
      list.sort((a, b) => b.createdAt - a.createdAt);
    }

    if (sortType === "avgDesc") {
      list.sort((a, b) => b.avg - a.avg);
    }

    if (sortType === "avgAsc") {
      list.sort((a, b) => a.avg - b.avg);
    }

    if (sortType === "studentNoAsc") {
      list.sort((a, b) => a.studentNo.localeCompare(b.studentNo));
    }

    return list;
  }, [students, searchText, gradeFilter, sortType]);

  const stats = useMemo(() => {
    if (filteredStudents.length === 0) {
      return {
        count: 0,
        totalAvg: 0,
        koreanAvg: 0,
        englishAvg: 0,
        mathAvg: 0,
        maxStudent: null,
      };
    }

    const count = filteredStudents.length;

    const koreanSum = filteredStudents.reduce(
      (sum, student) => sum + Number(student.korean),
      0
    );

    const englishSum = filteredStudents.reduce(
      (sum, student) => sum + Number(student.english),
      0
    );

    const mathSum = filteredStudents.reduce(
      (sum, student) => sum + Number(student.math),
      0
    );

    const totalAvgSum = filteredStudents.reduce(
      (sum, student) => sum + Number(student.avg),
      0
    );

    const maxStudent = [...filteredStudents].sort((a, b) => b.avg - a.avg)[0];

    return {
      count,
      koreanAvg: (koreanSum / count).toFixed(2),
      englishAvg: (englishSum / count).toFixed(2),
      mathAvg: (mathSum / count).toFixed(2),
      totalAvg: (totalAvgSum / count).toFixed(2),
      maxStudent,
    };
  }, [filteredStudents]);

  const preview =
    form.korean !== "" && form.english !== "" && form.math !== ""
      ? calculateScore(form.korean, form.english, form.math)
      : null;

  return (
    <div className="container">
      <h1>성적 관리 프로그램</h1>
      <p className="sub-title">
        React + Firebase Realtime Database CRUD / 검색 / 정렬 / 필터링 / 통계
      </p>

      <form className="score-form" onSubmit={onSubmit}>
        <input
          type="text"
          name="className"
          placeholder="반"
          value={form.className}
          onChange={onChange}
        />

        <input
          type="text"
          name="studentNo"
          placeholder="학번"
          value={form.studentNo}
          onChange={onChange}
        />

        <input
          type="text"
          name="name"
          placeholder="이름"
          value={form.name}
          onChange={onChange}
        />

        <input
          type="number"
          name="korean"
          placeholder="국어"
          value={form.korean}
          onChange={onChange}
          min="0"
          max="100"
        />

        <input
          type="number"
          name="english"
          placeholder="영어"
          value={form.english}
          onChange={onChange}
          min="0"
          max="100"
        />

        <input
          type="number"
          name="math"
          placeholder="수학"
          value={form.math}
          onChange={onChange}
          min="0"
          max="100"
        />

        <button type="submit">{editId ? "수정완료" : "저장"}</button>

        {editId && (
          <button type="button" onClick={onCancelEdit} className="cancel-btn">
            취소
          </button>
        )}
      </form>

      {preview && (
        <div className="preview">
          총점: {preview.total} / 평균: {preview.avg} / 학점: {preview.grade}
        </div>
      )}

      <div className="control-box">
        <input
          type="text"
          placeholder="반, 학번, 이름 검색"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />

        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
        >
          <option value="ALL">전체 학점</option>
          <option value="A">A 학점</option>
          <option value="B">B 학점</option>
          <option value="C">C 학점</option>
          <option value="D">D 학점</option>
          <option value="F">F 학점</option>
        </select>

        <select value={sortType} onChange={(e) => setSortType(e.target.value)}>
          <option value="createdAtDesc">최신순</option>
          <option value="avgDesc">평균 높은순</option>
          <option value="avgAsc">평균 낮은순</option>
          <option value="studentNoAsc">학번순</option>
        </select>
      </div>

      <div className="stats-box">
        <div>
          <strong>조회 인원</strong>
          <span>{stats.count}명</span>
        </div>

        <div>
          <strong>전체 평균</strong>
          <span>{stats.totalAvg}</span>
        </div>

        <div>
          <strong>국어 평균</strong>
          <span>{stats.koreanAvg}</span>
        </div>

        <div>
          <strong>영어 평균</strong>
          <span>{stats.englishAvg}</span>
        </div>

        <div>
          <strong>수학 평균</strong>
          <span>{stats.mathAvg}</span>
        </div>

        <div>
          <strong>1등</strong>
          <span>
            {stats.maxStudent
              ? `${stats.maxStudent.name} (${stats.maxStudent.avg})`
              : "-"}
          </span>
        </div>
      </div>

      <h2>성적 목록</h2>

      <table>
        <thead>
          <tr>
            <th>반</th>
            <th>학번</th>
            <th>이름</th>
            <th>국어</th>
            <th>영어</th>
            <th>수학</th>
            <th>총점</th>
            <th>평균</th>
            <th>학점</th>
            <th>수정</th>
            <th>삭제</th>
          </tr>
        </thead>

        <tbody>
          {filteredStudents.length === 0 ? (
            <tr>
              <td colSpan="11">등록된 성적이 없습니다.</td>
            </tr>
          ) : (
            filteredStudents.map((student) => (
              <tr key={student.id}>
                <td>{student.className}</td>
                <td>{student.studentNo}</td>
                <td>{student.name}</td>
                <td>{student.korean}</td>
                <td>{student.english}</td>
                <td>{student.math}</td>
                <td>{student.total}</td>
                <td>{student.avg}</td>
                <td>
                  <strong>{student.grade}</strong>
                </td>
                <td>
                  <button onClick={() => onEdit(student)}>수정</button>
                </td>
                <td>
                  <button
                    onClick={() => onDelete(student.id)}
                    className="delete-btn"
                  >
                    삭제
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default App;