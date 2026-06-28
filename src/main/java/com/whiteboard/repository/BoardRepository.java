package com.whiteboard.repository;

import com.whiteboard.model.Board;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Spring Data MongoDB repository for {@link Board} documents.
 */
@Repository
public interface BoardRepository extends MongoRepository<Board, String> {

    List<Board> findByOwnerId(String ownerId);
}
