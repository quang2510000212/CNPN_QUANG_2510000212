# Chuẩn viết code

Áp dụng cho `backend/` và `frontend/`, cho người và mọi agent. Đơn giản đứng trước design pattern.
Số ngày, số tiền trong ví dụ chỉ để minh họa, không phải quy định của thư viện.

## 1. Đặt tên

- Dùng thuật ngữ của FSD. Tên phải nói rõ ý nghĩa.
- Hàm là động từ. Boolean bắt đầu bằng `is`, `has`, `can`.
- Code bằng tiếng Anh. Chữ hiển thị trên giao diện bằng tiếng Việt.

| Sai | Đúng |
|---|---|
| `int d` | `int overdueDays` |
| `boolean flag` | `boolean isOverdue` |
| `void book(Loan l)` | `void returnLoan(Loan loan)` |
| `calc()` | `calculateLateFee()` |
| `List<Loan> list` | `List<Loan> overdueLoans` |

## 2. Backend

- Luồng: Controller → Service → Repository. Controller không chứa nghiệp vụ.
- API nhận và trả DTO, không trả Entity.
- Dùng constructor injection. Không `@Autowired` trên field.
- Xử lý lỗi tập trung ở một `@RestControllerAdvice`. Không nuốt exception.
- Quyền được kiểm tra ở server, theo mã quyền. Ẩn nút ở frontend không phải bảo mật.

Sai:

```java
@RestController
class LoanController {
    @Autowired private LoanRepository loans;

    @PostMapping("/loans")
    Loan create(@RequestBody Loan loan, Authentication auth) {
        if (hasRole(auth, "LIBRARIAN")) {   // theo tên vai trò
            return loans.save(loan);        // nghiệp vụ trong controller, lộ Entity
        }
        return null;                        // lỗi bị che
    }
}
```

Đúng:

```java
@RestController
class LoanController {
    private final LoanService loanService;

    LoanController(LoanService loanService) {
        this.loanService = loanService;
    }

    @PostMapping("/loans")
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    LoanResponse create(@Valid @RequestBody CreateLoanRequest request) {
        return loanService.createLoan(request);
    }
}
```

## 3. Frontend

- Tách ba lớp: hàm gọi API, hook quản lý dữ liệu, component hiển thị.
- Mỗi component một nhiệm vụ.
- Logic quyền viết một chỗ (ví dụ hook `usePermission`), không lặp ở từng màn hình.
- Không dùng `useEffect` cho giá trị tính được ngay khi render.

Sai:

```jsx
function ReportPage({ user }) {
  const [loans, setLoans] = useState([]);
  const [overdueCount, setOverdueCount] = useState(0);
  useEffect(() => { fetch('/api/loans').then(r => r.json()).then(setLoans); }, []);
  useEffect(() => { setOverdueCount(loans.filter(l => l.isOverdue).length); }, [loans]);
  if (user.role !== 'ADMIN') return null;
  return <p>Quá hạn: {overdueCount}</p>;
}
```

Đúng:

```jsx
function OverdueSummary() {
  const { loans } = useLoans();               // hook gọi loanApi
  const overdueCount = loans.filter((loan) => loan.isOverdue).length;
  return <p>Quá hạn: {overdueCount}</p>;
}

function ReportPage() {
  const canViewReport = usePermission('REPORT_VIEW');
  return canViewReport ? <OverdueSummary /> : <Forbidden />;
}
```

## 4. Khi nào dùng design pattern

Chỉ dùng khi có vấn đề thật cần nó. Không dựng sẵn cho tương lai.

- Phạt trả muộn chỉ có một cách tính: viết một hàm.
- Có từ hai cách tính thật trong yêu cầu (ví dụ theo ngày và theo mức cố định): dùng Strategy.
- Interface chỉ có một lớp cài đặt và không có lý do khác: bỏ interface.

Sai (chỉ có một cách tính):

```java
interface FeeStrategy { BigDecimal calculate(long overdueDays); }
class DailyFeeStrategy implements FeeStrategy { /* ... */ }
class FeeStrategyFactory { /* ... */ }
```

Đúng:

```java
BigDecimal calculateLateFee(long overdueDays, BigDecimal feePerDay) {
    return feePerDay.multiply(BigDecimal.valueOf(overdueDays));
}
```

## 5. Anti-pattern cần tránh

| Anti-pattern | Làm thay thế |
|---|---|
| God class (`LibraryService` làm mọi việc) | Tách theo nghiệp vụ: mượn trả, phạt, báo cáo |
| Nghiệp vụ trong controller hoặc component | Đưa vào service hoặc hook |
| Số và chuỗi "ma thuật" (`days > 14`) | Hằng số hoặc cấu hình có tên (`maxLoanDays`) |
| Nuốt exception (`catch (Exception e) {}`) | Ném lỗi nghiệp vụ, xử lý tập trung |
| Truy vấn N+1 (lấy độc giả từng phiếu mượn) | Fetch join hoặc `@EntityGraph` |
| Trả thẳng Entity ra API | Ánh xạ sang DTO |
| Copy-paste | Tách hàm hoặc component khi logic thật sự giống |
| Trừu tượng hóa sớm | Viết thẳng, tách khi cần |
| `useEffect` thừa | Tính khi render hoặc xử lý trong event handler |
| Hard-code tên vai trò | Kiểm tra mã quyền (`LOAN_CREATE`, `REPORT_VIEW`) |

## 6. Test

- Test kiểm tra ý định nghiệp vụ, không chỉ chạy qua code.
- Ghi lý do nghiệp vụ và mã BR/FR. `BR-xx`, `FR-xx` dưới đây là chỗ điền mã thật.
- Đổi luật nghiệp vụ thì test phải đỏ.

Sai (không nói vì sao, gần như không thể đỏ):

```java
@Test
void test1() {
    assertNotNull(lateFeeService.calculateLateFee(3, FEE_PER_DAY));
}
```

Đúng:

```java
// BR-xx, FR-xx: trả đúng hạn không bị phạt, để độc giả không bị thu oan.
@Test
void returningOnDueDateChargesNoFee() {
    Loan loan = loanDueOn(LocalDate.of(2027, 1, 15));      // ngày ví dụ

    Receipt receipt = loanService.returnLoan(loan.getId(), LocalDate.of(2027, 1, 15));

    assertThat(receipt.lateFee()).isEqualByComparingTo(BigDecimal.ZERO);
}
```

Với phân quyền, test cả hai phía: có quyền thì được, thiếu quyền thì nhận 403.

## 7. Công cụ

Linter và formatter của FE và BE được cấu hình ở việc đầu tiên của Sprint 1. Chạy trên máy trước mỗi PR.
Việc máy kiểm tra được thì để máy làm.
