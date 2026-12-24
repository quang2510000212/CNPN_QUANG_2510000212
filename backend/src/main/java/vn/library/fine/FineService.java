package vn.library.fine;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.PageResponse;

/** Khoản phạt (FR-34). */
@Service
class FineService {

    private final FineRepository fines;

    FineService(FineRepository fines) {
        this.fines = fines;
    }

    @Transactional(readOnly = true)
    public PageResponse<FineResponse> search(FineFilter filter, Pageable page) {
        return fines.search(filter, page);
    }
}
